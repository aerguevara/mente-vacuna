import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeAnswer,
  areAnswersSimilar,
  autoGroupAnswers,
  mergeGroups,
  splitEntryFromGroup,
  evaluateRound,
} from './gameEngine.ts';
import { QUESTION_BANK } from './questions.ts';
import { ALL_CATEGORIES, type AnswerEntry } from '../../shared/types.ts';

function makeEntry(id: string, answer: string): AnswerEntry {
  return {
    playerId: id,
    playerName: `Player ${id}`,
    playerAvatar: '🐮',
    rawAnswer: answer,
  };
}

test('normalizeAnswer strips accents, case, punctuation, and leading articles', () => {
  assert.equal(normalizeAnswer('  El Plátano!! '), 'platano');
  assert.equal(normalizeAnswer('Una  manzana.'), 'manzana');
  assert.equal(normalizeAnswer('Café con leche'), 'cafe con leche');
});

test('areAnswersSimilar matches plurals and small typos', () => {
  assert.equal(areAnswersSimilar('Plátano', 'platanos'), true);
  assert.equal(areAnswersSimilar('El café', 'cafe'), true);
  assert.equal(areAnswersSimilar('Chocolate', 'chocolte'), true);
  assert.equal(areAnswersSimilar('Manzana', 'Naranja'), false);
});

test('autoGroupAnswers clusters similar answers and sorts by group size', () => {
  const groups = autoGroupAnswers([
    makeEntry('p1', 'El plátano'),
    makeEntry('p2', 'platanos'),
    makeEntry('p3', 'Limón'),
    makeEntry('p4', 'PLÁTANO!'),
  ]);

  assert.equal(groups.length, 2);
  assert.equal(groups[0].entries.length, 3);
  assert.equal(groups[1].entries.length, 1);
});

test('mergeGroups and splitEntryFromGroup work cleanly', () => {
  const initial = autoGroupAnswers([
    makeEntry('p1', 'Café con leche'),
    makeEntry('p2', 'Un cafelito'),
    makeEntry('p3', 'Té verde'),
  ]);
  assert.equal(initial.length, 3);

  const cafe1 = initial.find((g) => g.entries.some((e) => e.playerId === 'p1'))!;
  const cafe2 = initial.find((g) => g.entries.some((e) => e.playerId === 'p2'))!;

  const merged = mergeGroups(initial, cafe2.id, cafe1.id);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].entries.length, 2);

  const split = splitEntryFromGroup(merged, merged[0].id, 'p2');
  assert.equal(split.length, 3);
});

test('evaluateRound awards Herd +1 and assigns Pink Cow to single unique answer', () => {
  const groups = autoGroupAnswers([
    makeEntry('p1', 'Plátano'),
    makeEntry('p2', 'plátanos'),
    makeEntry('p3', 'Plátano'),
    makeEntry('p4', 'Limón'),
  ]);
  const players = [
    { id: 'p1', score: 0 },
    { id: 'p2', score: 0 },
    { id: 'p3', score: 0 },
    { id: 'p4', score: 0 },
  ];

  const outcome = evaluateRound(groups, players, null, 8);
  assert.equal(outcome.herdReason, 'winner');
  assert.deepEqual(outcome.herdWinnerIds.sort(), ['p1', 'p2', 'p3']);
  assert.equal(outcome.pinkCowReason, 'assigned');
  assert.equal(outcome.pinkCowRecipientId, 'p4');
  assert.equal(outcome.pinkCowChanged, true);
  assert.deepEqual(outcome.winnerIds, []);
});

test('evaluateRound handles tie for largest group (no points) and 2+ unique answers (Pink Cow unchanged)', () => {
  const groups = autoGroupAnswers([
    makeEntry('p1', 'Rojo'),
    makeEntry('p2', 'Rojo'),
    makeEntry('p3', 'Azul'),
    makeEntry('p4', 'Azul'),
    makeEntry('p5', 'Verde'),
    makeEntry('p6', 'Amarillo'),
  ]);
  const players = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'].map((id) => ({ id, score: 2 }));

  const outcome = evaluateRound(groups, players, 'p1', 8);
  assert.equal(outcome.herdReason, 'tie');
  assert.deepEqual(outcome.herdWinnerIds, []);
  assert.equal(outcome.pinkCowReason, 'kept_multiple_unique');
  assert.equal(outcome.pinkCowRecipientId, 'p1');
  assert.equal(outcome.pinkCowChanged, false);
});

test('evaluateRound blocks victory when holding Pink Cow, and triggers immediate win once Pink Cow moves', () => {
  const groups1 = autoGroupAnswers([
    makeEntry('p1', 'Pizza'),
    makeEntry('p2', 'Pizza'),
    makeEntry('p3', 'Pasta'),
    makeEntry('p4', 'Sushi'),
  ]);
  // p1 has 7 points and holds Pink Cow; gets +1 -> 8 points, still holds Pink Cow (2 singletons)
  const players1 = [
    { id: 'p1', score: 7 },
    { id: 'p2', score: 3 },
    { id: 'p3', score: 2 },
    { id: 'p4', score: 1 },
  ];
  const outcome1 = evaluateRound(groups1, players1, 'p1', 8);
  assert.equal(outcome1.pinkCowRecipientId, 'p1');
  assert.deepEqual(outcome1.winnerIds, []); // Blocked by Pink Cow!

  // Next round: p1 already has 8 points and holds Pink Cow; p4 is the sole unique answer -> Pink Cow moves to p4 -> p1 wins immediately!
  const groups2 = autoGroupAnswers([
    makeEntry('p1', 'Perro'),
    makeEntry('p2', 'Perro'),
    makeEntry('p3', 'Perro'),
    makeEntry('p4', 'Ornitorrinco'),
  ]);
  const players2 = [
    { id: 'p1', score: 8 },
    { id: 'p2', score: 4 },
    { id: 'p3', score: 2 },
    { id: 'p4', score: 1 },
  ];
  const outcome2 = evaluateRound(groups2, players2, 'p1', 8);
  assert.equal(outcome2.pinkCowRecipientId, 'p4');
  assert.equal(outcome2.pinkCowChanged, true);
  assert.deepEqual(outcome2.winnerIds, ['p1']);
});

test('QUESTION_BANK has 240 unique, valid questions balanced across all categories', () => {
  assert.equal(QUESTION_BANK.length, 240);

  const ids = new Set<string>();
  const normalizedTexts = new Set<string>();
  const validCategories = new Set(ALL_CATEGORIES.map((c) => c.id));
  const countsByCategory = new Map<string, number>();

  for (const q of QUESTION_BANK) {
    assert.ok(q.id.trim().length > 0, 'Question id must be non-empty');
    assert.ok(!ids.has(q.id), `Duplicate question id: ${q.id}`);
    ids.add(q.id);

    assert.ok(q.text.trim().length >= 10, `Question text too short: ${q.text}`);
    const normText = normalizeAnswer(q.text);
    assert.ok(!normalizedTexts.has(normText), `Duplicate question text: ${q.text}`);
    normalizedTexts.add(normText);

    assert.ok(validCategories.has(q.category as never), `Invalid category: ${q.category}`);
    countsByCategory.set(q.category, (countsByCategory.get(q.category) ?? 0) + 1);
  }

  for (const cat of ALL_CATEGORIES) {
    assert.equal(
      countsByCategory.get(cat.id),
      40,
      `Expected 40 questions in category "${cat.id}", got ${countsByCategory.get(cat.id)}`
    );
  }
});
