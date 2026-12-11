# SchoolWorld · โรงเรียนออนไลน์

Thai-language multiplayer school (Express + Socket.IO + Canvas). Open guest access: pick a nickname and play, no login.

    npm install && npm start      # http://localhost:3000 (PORT env overrides)

Env vars: `TEACHER_CODE` (optional, enables teacher sign-in at `/teacher`), `CHAT_OPEN=false` (start with student chat paused), `SESSION_SECRET` (optional).
Health check: `GET /health`. Deploy on Render with the included `render.yaml` (free plan, Singapore).
Live proximity voice is disabled in this build (no TURN relay).
