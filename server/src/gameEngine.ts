import type { AnswerEntry, AnswerGroup, RoundOutcome } from '../../shared/types.js';

const LEADING_STOPWORDS = new Set([
  'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas',
  'mi', 'mis', 'tu', 'tus', 'su', 'sus', 'al', 'del', 'de',
]);

/**
 * Normalizes a Spanish text answer for smart grouping:
 * - Lowercases
 * - Removes accents/diacritics
 * - Removes punctuation
 * - Collapses spaces
 * - Strips leading Spanish articles/determiners if other words remain
 */
export function normalizeAnswer(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return '';

  const words = cleaned.split(' ');
  while (words.length > 1 && LEADING_STOPWORDS.has(words[0])) {
    words.shift();
  }

  return words.join(' ');
}

function singularizeWord(word: string): string {
  if (word.length <= 3) return word;
  if (word.endsWith('ces') && word.length > 4) {
    return word.slice(0, -3) + 'z';
  }
  if (word.endsWith('es') && word.length > 4 && !/[aeiou]es$/.test(word)) {
    return word.slice(0, -2);
  }
  if (word.endsWith('s') && !word.endsWith('ss')) {
    return word.slice(0, -1);
  }
  return word;
}

function canonicalKey(normalized: string): string {
  return normalized
    .split(' ')
    .map(singularizeWord)
    .join(' ');
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost
      );
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

export function areAnswersSimilar(aRaw: string, bRaw: string): boolean {
  const normA = normalizeAnswer(aRaw);
  const normB = normalizeAnswer(bRaw);
  if (!normA || !normB) return false;
  if (normA === normB) return true;

  const canA = canonicalKey(normA);
  const canB = canonicalKey(normB);
  if (canA === canB) return true;

  const maxLen = Math.max(canA.length, canB.length);
  if (maxLen < 4) return false;

  const dist = levenshtein(canA, canB);
  if (maxLen >= 8 && dist <= 2) return true;
  if (maxLen >= 4 && dist <= 1) return true;

  return false;
}

function formatDisplayLabel(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return 'Sin respuesta';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

export function sortGroups(groups: AnswerGroup[]): AnswerGroup[] {
  return [...groups].sort((a, b) => {
    if (b.entries.length !== a.entries.length) {
      return b.entries.length - a.entries.length;
    }
    return a.label.localeCompare(b.label, 'es');
  });
}

let groupSeq = 1;
function nextGroupId(): string {
  return `grp_${Date.now().toString(36)}_${groupSeq++}`;
}

/**
 * Automatically clusters submitted answers by normalized/fuzzy similarity.
 */
export function autoGroupAnswers(entries: AnswerEntry[]): AnswerGroup[] {
  const clusters: { representative: string; entries: AnswerEntry[] }[] = [];

  for (const entry of entries) {
    const trimmed = entry.rawAnswer.trim();
    if (!trimmed) continue;

    let matched = false;
    for (const cluster of clusters) {
      if (areAnswersSimilar(cluster.representative, trimmed)) {
        cluster.entries.push(entry);
        matched = true;
        break;
      }
    }

    if (!matched) {
      clusters.push({
        representative: trimmed,
        entries: [entry],
      });
    }
  }

  const groups: AnswerGroup[] = clusters.map((cluster) => ({
    id: nextGroupId(),
    label: formatDisplayLabel(cluster.representative),
    entries: cluster.entries,
  }));

  return sortGroups(groups);
}

export function mergeMultipleGroups(
  groups: AnswerGroup[],
  groupIds: string[]
): AnswerGroup[] {
  const uniqueIds = Array.from(new Set(groupIds));
  if (uniqueIds.length < 2) return groups;

  const selected = uniqueIds
    .map((id) => groups.find((g) => g.id === id))
    .filter((g): g is AnswerGroup => Boolean(g));
  if (selected.length < 2) return groups;

  // Pick the largest selected group as the target label/id
  selected.sort((a, b) => b.entries.length - a.entries.length);
  const [target, ...rest] = selected;
  const restIds = new Set(rest.map((g) => g.id));
  const mergedEntries = [
    ...target.entries,
    ...rest.flatMap((g) => g.entries),
  ];

  const updated = groups
    .filter((g) => !restIds.has(g.id))
    .map((g) =>
      g.id === target.id
        ? {
            ...g,
            entries: mergedEntries,
          }
        : g
    );

  return sortGroups(updated);
}

/**
 * Merges sourceGroupId into targetGroupId.
 */
export function mergeGroups(
  groups: AnswerGroup[],
  sourceGroupId: string,
  targetGroupId: string
): AnswerGroup[] {
  return mergeMultipleGroups(groups, [targetGroupId, sourceGroupId]);
}

/**
 * Splits a single player's entry out of a multi-entry group into its own group.
 */
export function splitEntryFromGroup(
  groups: AnswerGroup[],
  groupId: string,
  playerId: string
): AnswerGroup[] {
  const targetGroup = groups.find((g) => g.id === groupId);
  if (!targetGroup || targetGroup.entries.length <= 1) return groups;

  const entryToSplit = targetGroup.entries.find((e) => e.playerId === playerId);
  if (!entryToSplit) return groups;

  const remainingEntries = targetGroup.entries.filter((e) => e.playerId !== playerId);
  const updatedGroups = groups.map((g) =>
    g.id === groupId
      ? {
          ...g,
          label: formatDisplayLabel(remainingEntries[0].rawAnswer),
          entries: remainingEntries,
        }
      : g
  );

  const newGroup: AnswerGroup = {
    id: nextGroupId(),
    label: formatDisplayLabel(entryToSplit.rawAnswer),
    entries: [entryToSplit],
  };

  return sortGroups([...updatedGroups, newGroup]);
}

export interface PlayerScoreSnapshot {
  id: string;
  score: number;
}

/**
 * Evaluates Herd points, Pink Cow transfer, and game winners without mutating inputs.
 */
export function evaluateRound(
  groups: AnswerGroup[],
  players: PlayerScoreSnapshot[],
  currentPinkCowHolderId: string | null,
  targetScore: number
): RoundOutcome {
  if (groups.length === 0) {
    return {
      winningGroupId: null,
      winningGroupLabel: null,
      herdWinnerIds: [],
      herdReason: 'no_answers',
      pinkCowRecipientId: currentPinkCowHolderId,
      pinkCowPreviousHolderId: currentPinkCowHolderId,
      pinkCowReason: 'kept_no_unique',
      pinkCowChanged: false,
      winnerIds: [],
    };
  }

  // 1. Evaluate Herd (+1 point)
  const maxSize = Math.max(...groups.map((g) => g.entries.length));
  let winningGroupId: string | null = null;
  let winningGroupLabel: string | null = null;
  let herdWinnerIds: string[] = [];
  let herdReason: RoundOutcome['herdReason'] = 'all_unique';

  if (maxSize <= 1) {
    herdReason = 'all_unique';
  } else {
    const largestGroups = groups.filter((g) => g.entries.length === maxSize);
    if (largestGroups.length > 1) {
      herdReason = 'tie';
    } else {
      const winnerGroup = largestGroups[0];
      herdReason = 'winner';
      winningGroupId = winnerGroup.id;
      winningGroupLabel = winnerGroup.label;
      herdWinnerIds = winnerGroup.entries.map((e) => e.playerId);
    }
  }

  // 2. Evaluate Pink Cow
  const singletonGroups = groups.filter((g) => g.entries.length === 1);
  let pinkCowRecipientId: string | null = currentPinkCowHolderId;
  let pinkCowReason: RoundOutcome['pinkCowReason'] = 'kept_no_unique';
  let pinkCowChanged = false;

  if (singletonGroups.length === 1) {
    pinkCowRecipientId = singletonGroups[0].entries[0].playerId;
    pinkCowReason = 'assigned';
    pinkCowChanged = pinkCowRecipientId !== currentPinkCowHolderId;
  } else if (singletonGroups.length >= 2) {
    pinkCowReason = 'kept_multiple_unique';
  } else {
    pinkCowReason = 'kept_no_unique';
  }

  // 3. Evaluate Overall Game Winner(s)
  const herdWinnerSet = new Set(herdWinnerIds);
  const projectedScores = players.map((p) => ({
    id: p.id,
    score: p.score + (herdWinnerSet.has(p.id) ? 1 : 0),
  }));

  const eligibleWinners = projectedScores.filter(
    (p) => p.score >= targetScore && p.id !== pinkCowRecipientId
  );

  let winnerIds: string[] = [];
  if (eligibleWinners.length > 0) {
    const topScore = Math.max(...eligibleWinners.map((p) => p.score));
    winnerIds = eligibleWinners.filter((p) => p.score === topScore).map((p) => p.id);
  }

  return {
    winningGroupId,
    winningGroupLabel,
    herdWinnerIds,
    herdReason,
    pinkCowRecipientId,
    pinkCowPreviousHolderId: currentPinkCowHolderId,
    pinkCowReason,
    pinkCowChanged,
    winnerIds,
  };
}
