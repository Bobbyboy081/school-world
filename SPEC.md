# SchoolWorld (โรงเรียนออนไลน์) — Phase 1 MVP Spec

A cute 2D top-down online school community web game. Friends, students and teachers walk around a school together, chat, emote, dress up, and play music.

## Stack
- Node.js + Express + Socket.IO server (`server.js`), serving static frontend from `public/`.
- Frontend: plain HTML5 Canvas, vanilla JS (ES modules or a few script files), no build step. Files e.g. `public/index.html`, `public/style.css`, `public/game.js` (+ optional modules like `map.js`, `sprites.js`, `audio.js`).
- Socket.IO client served from `/socket.io/socket.io.js` (no CDN needed).
- `npm install && npm start` must work. Listen on `0.0.0.0`, port `process.env.PORT || 3000`.
- No external image URLs. All art is procedural on Canvas.

## Language & Vibe
- All UI labels in friendly Thai.
- Cozy pastel 2D top-down pixel/chibi look, drawn procedurally: cute big-head chibi characters, soft shadows, walking bob animation, warm school tiles.
- Fonts: use system fonts with Thai support (e.g. "Sarabun", "Noto Sans Thai", system-ui sans-serif fallbacks).

## Character Creator & Dress-Up
Lobby modal on first load, and an in-game "แต่งตัว" button to reopen it. Persist choices in localStorage.
- Display name (ชื่อเล่น), max ~16 chars
- Role: `นักเรียน` or `ครู` (teacher gets a cute star/badge)
- Skin tone (5 tones), hairstyle (5 cute styles) + hair color, shirt style (e.g. tee, uniform, hoodie, dress) + color, pants/skirt color, accessory (none, glasses, cap, bow, headphones)
- Live preview canvas of the character in the modal, updates instantly.
- Changing outfit in game updates for all other players.

## School Map (tile based, walkable, with collision)
Tile map (e.g. 48 x 36 tiles, 32px tiles), drawn with tile rendering and collision. Areas:
1. ลานโรงเรียน (Courtyard): grass, stone path, trees, benches, flower beds, a fountain in the middle.
2. ห้องเรียน (Classroom): wooden floor, desks and chairs, and an interactive blackboard. Clicking it or pressing E nearby opens a small editor; any player (teachers highlighted) can update the board text and it syncs in real time to everyone and persists in server memory (new joiners get current text).
3. ห้องดนตรี (Music Room): stage, grand piano, drum kit, music-note decor. Walking up to an instrument and pressing E / click opens a mini play UI (piano keys, drum pads) using Web Audio synthesized notes; sounds are broadcast to nearby players (within a radius) who hear them with volume falloff. Show floating music notes.
4. มุมนั่งเล่น / บ้านพัก (Cozy lounge): sofas, rugs, tables, plants.
- Doors/openings between areas, walls and furniture block movement (collision for the player; server clamps positions to map bounds).
- Room labels drawn on the map and a small minimap or a "ตอนนี้อยู่: <room>" location indicator.

## Multiplayer & Social (Socket.IO)
- Real-time movement with client interpolation of remote players; send position at ~15-20 Hz.
- Controls: WASD / arrow keys on desktop; click/tap-to-move (simple path or straight with collision slide) and an optional virtual D-pad on touch devices.
- Floating player name + role badge (`ครู` / `นักเรียน`) above each character.
- Chat panel (collapsible on mobile) + speech bubbles above heads for ~5 seconds. Sanitize/limit message length (200 chars) and rate-limit server side.
- Emote buttons: 👋 สวัสดี, ❤️ หัวใจ, 🎵 โน้ตเพลง, 😂 ฮ่าๆ, 👏 ปรบมือ — float above the character for ~2-3 s.
- Online player list and count; join/leave system messages in chat.
- Server is authoritative-ish: validates names, appearance values, movement speed sanity, and rate limits.

## Quality
- Clean, modular, bug-free code. Responsive on desktop Mac and iPhone Safari (viewport meta, touch handling, no page scroll/zoom while playing, HiDPI canvas scaling).
- Smooth 60fps rendering with camera follow clamped to map bounds.
- Proper Socket.IO reconnect handling (show "กำลังเชื่อมต่อใหม่..." banner, re-send join/appearance on reconnect).
- Audio context starts on first user gesture (iOS requirement).
- Include a short README.md with run instructions.
