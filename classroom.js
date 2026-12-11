import { createHash, timingSafeEqual, randomBytes, createHmac } from 'node:crypto';

// Open guest access: anyone with the URL can join as a student.
// Optional teacher role: set TEACHER_CODE (env) and sign in at /teacher.
const teacherCode = (process.env.TEACHER_CODE ?? '').trim();
const sessionKey = process.env.SESSION_SECRET ? Buffer.from(process.env.SESSION_SECRET) : randomBytes(32);
const cookie = 'schoolworld_teacher';
const hours = 10;
const digest = s => createHash('sha256').update(s).digest();
const teacherHash = digest(teacherCode);
const mac = input => createHmac('sha256', sessionKey).update(input).digest('base64url');
const matches = (a, b) => { const aa = Buffer.from(a), bb = Buffer.from(b); return aa.length === bb.length && timingSafeEqual(aa, bb); };

function roleFor(req) {
  if (!teacherCode) return 'student';
  const val = (req.headers.cookie ?? '').split(';').map(x => x.trim()).find(x => x.startsWith(cookie + '='))?.slice(cookie.length + 1);
  if (!val || val.length > 125) return 'student';
  const [role, until, nonce, signature, extra] = val.split('.');
  if (extra !== undefined || role !== 'teacher' || !/^\d+$/.test(until) || !nonce || !signature || Number(until) <= Date.now()) return 'student';
  return matches(mac(role + '.' + until + '.' + nonce), signature) ? 'teacher' : 'student';
}
function originOkay(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try { return new URL(origin).host === req.headers.host; } catch { return false; }
}
const page = (msg = '') => `<!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SchoolWorld · ครู</title><style>body{margin:0;min-height:100svh;display:grid;place-items:center;font-family:system-ui,sans-serif;background:#eef0e1;color:#4d3e54}main{box-sizing:border-box;width:min(420px,93vw);border-radius:24px;background:#fff9ef;padding:30px;box-shadow:0 14px 42px #5d6c4e22}h1{margin:0}label,input,button{display:block;width:100%;box-sizing:border-box}input,button{font:inherit;border-radius:10px;padding:10px;margin-top:8px}input{border:1px solid #b8a6bb}button{border:0;background:#674a77;color:#fff;font-weight:650}small{color:#a1445e}a{color:#674a77}</style></head><body><main><h1>🌼 ครูเข้าสู่ระบบ</h1><p>นักเรียนไม่ต้องล็อกอิน <a href="/">กลับไปเล่น</a></p><form action="/classroom/sign-in" method="post"><label>รหัสครู<input name="code" type="password" maxlength="96" required autocomplete="current-password"></label><button>เข้าเป็นครู</button></form><small role="status">${msg}</small></main></body></html>`;

export function installClassroom(app, io, parse) {
  const attempts = new Map();
  setInterval(() => { const now = Date.now(); for (const [ip, b] of attempts) if (now > b.until) attempts.delete(ip); }, 60000).unref();
  app.set('trust proxy', 1);
  app.use((req, res, next) => {
    res.set('Referrer-Policy', 'no-referrer');
    res.set('X-Content-Type-Options', 'nosniff');
    next();
  });
  app.get('/teacher', (req, res) => { res.set('Cache-Control', 'no-store'); res.send(teacherCode ? page() : page('ยังไม่ได้ตั้งรหัสครูบนเซิร์ฟเวอร์')); });
  app.post('/classroom/sign-in', parse, (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!teacherCode) return res.status(404).send(page('ยังไม่ได้ตั้งรหัสครูบนเซิร์ฟเวอร์'));
    if (!originOkay(req)) return res.sendStatus(403);
    const address = req.ip;
    const now = Date.now();
    let bucket = attempts.get(address);
    if (!bucket || now > bucket.until) { if (attempts.size >= 512) return res.sendStatus(429); attempts.set(address, bucket = { n: 0, until: now + 60000 }); }
    const v = digest(typeof req.body?.code === 'string' ? req.body.code.trim() : '');
    if (!timingSafeEqual(v, teacherHash)) {
      if (bucket.n++ >= 8) return res.status(429).send(page('ลองหลายครั้งเกินไป รอประมาณ 1 นาที'));
      return res.status(401).send(page('รหัสไม่ถูกต้อง'));
    }
    const t = 'teacher.' + (now + hours * 3600000) + '.' + randomBytes(16).toString('hex');
    const secure = req.secure || req.headers['x-forwarded-proto'] === 'https';
    res.set('Set-Cookie', cookie + '=' + t + '.' + mac(t) + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + hours * 3600 + (secure ? '; Secure' : ''));
    res.redirect(303, '/');
  });
  io.use((socket, next) => {
    if (!originOkay(socket.request)) return next(new Error('BAD_ORIGIN'));
    socket.data.teacher = roleFor(socket.request) === 'teacher';
    next();
  });
}
