# 🐮 Mente Vacuna — Juego Web Multijugador en Tiempo Real

Aplicación web multijugador mobile-first inspirada en **Mente Vacuna (Herd Mentality)**, diseñada para jugar en grupo (de 3 a 15 personas) directamente desde el navegador del móvil sin registros ni descargas.

## ✨ Características principales
- **Estilo Jackbox Games**: Código de sala de 4 letras, código QR escaneable y botón de copiar enlace directo (`/?room=XXXX`).
- **Agrupación inteligente + control manual**: Agrupa automáticamente respuestas equivalentes (ignorando mayúsculas, tildes, artículos iniciales, plurales y pequeños errores tipográficos) y permite al anfitrión **fusionar o separar grupos con un toque** antes de confirmar puntos.
- **Reglas oficiales completas**: Puntos del Rebaño (+1), gestión de empates, **Vaca Rosa** (bloquea la victoria hasta que otro jugador dé la única respuesta distinta) y victoria inmediata al librarse de ella con los puntos objetivo.
- **240 preguntas nuevas y graciosas en español** repartidas en 6 categorías (40 por categoría), sin repeticiones dentro de la misma partida.
- **Modo Fiesta**: Cada jugador puede escribir 1 o 2 preguntas secretas propias antes de empezar, que se mezclan en el mazo.
- **Resiliencia móvil**: Reconexión automática al recargar o desbloquear la pantalla mediante token persistido en `localStorage`.
- **Efectos de sonido sintetizados**: Mugido de vaca al recibir la Vaca Rosa, sonidos de puntos y fanfarria de podio (con botón para silenciar).

## 🚀 Ejecutar en local

Requisitos: **Node.js 20+** y **npm**.

```bash
cd mente-vacuna
npm run install:all
npm run dev
```

- Frontend (Vite): `http://localhost:5173`
- Backend (Express + Socket.IO): `http://localhost:3001`

> 💡 Para probar desde varios móviles en tu misma red Wi-Fi, abre en los teléfonos `http://<TU_IP_LOCAL>:5173`.

## 🧪 Ejecutar tests y compilación de producción

```bash
npm test
npm run build
npm start
```

En modo producción (`npm start`), Express sirve tanto el frontend compilado (`client/dist`) como WebSockets en un único puerto (`PORT`, por defecto `3001`).

## ☁️ Despliegue en producción

### Opción 1: Render (recomendada, 1 clic)
1. Sube el proyecto a un repositorio de GitHub.
2. En [Render](https://render.com), selecciona **New → Blueprint** y conecta el repositorio (detectará automáticamente `render.yaml`).
3. Render ejecutará `npm run install:all && npm run build` y arrancará con `npm start`.

### Opción 2: Railway / Fly.io / Docker
El repositorio incluye un `Dockerfile` multi-stage listo para producción:

```bash
docker build -t mente-vacuna .
docker run -p 3001:3001 mente-vacuna
```
