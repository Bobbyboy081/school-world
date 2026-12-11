import express from 'express';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { installClassroom } from './classroom.js';
import { createCampusActivities } from './campus-activities.js';
import {
  HEIGHT, WIDTH, SPEED, SPAWN, EMOTES, HEARING, REACH, clean, distance, move, roomAt,
  profile, stations, canReach
} from './public/world.js';

const app = express();
const server = createServer(app);
const io = new Server(server, { maxHttpBufferSize: 8192 });
installClassroom(app,io,express.urlencoded({extended:false,limit:'1kb'}));
app.get('/health', (req, res) => res.status(200).type('text/plain').send('ok'));
app.use(express.static(fileURLToPath(new URL('./public', import.meta.url))));
let chatOpen = process.env.CHAT_OPEN !== 'false';
const policy = () => ({chatOpen});
const players = new Map();
const campus = createCampusActivities(io);
const moves = new Map();
setInterval(() => {
  if (!moves.size) return;
  io.volatile.emit('moves', [...moves.values()]);
  moves.clear();
}, 80).unref();
const voiceIds = new Set();
const VOICE_RADIUS = 240;
const MAX_VOICE_PEERS = 6;
function voiceVolume(a, b) {
  if (!a || !b || roomAt(a.x, a.y) !== roomAt(b.x, b.y)) return 0;
  const gap = distance(a, b);
  return Math.max(0, Math.min(1, (VOICE_RADIUS - gap) / (VOICE_RADIUS - 48)));
}
function voicePairs() {
  const ids = [...voiceIds].sort();
  const pairs = new Map(ids.map(id => [id, []]));
  for (let i = 0; i < ids.length; i++) {
    const a = pairs.get(ids[i]);
    if (a.length >= MAX_VOICE_PEERS) continue;
    for (let j = i + 1; j < ids.length && a.length < MAX_VOICE_PEERS; j++) {
      const b = pairs.get(ids[j]);
      if (b.length >= MAX_VOICE_PEERS) continue;
      const volume = voiceVolume(players.get(ids[i]), players.get(ids[j]));
      if (volume <= 0) continue;
      a.push({ id: ids[j], volume });
      b.push({ id: ids[i], volume });
    }
  }
  return pairs;
}
let activePairs = new Map();
function syncVoice() {
  activePairs = voicePairs();
  for (const [id, peers] of activePairs) io.to(id).volatile.emit('voice:peers', peers);
}
setInterval(syncVoice, 220).unref();
let board = { text: 'ยินดีต้อนรับสู่โรงเรียนออนไลน์ 🌼', author: '', role: 0 };

io.on('connection', socket => {
  const cooldown = new Map();
  let player;
  campus.bind(socket, () => player);
  let lastMove;
  const iceBudget = new Map();
  function voiceIceAllowed(to) {
    const now = Date.now();
    let budget = iceBudget.get(to);
    if (!budget || now - budget.from >= 1000) iceBudget.set(to, budget = {from: now, count: 0});
    return ++budget.count <= 48;
  }
  function allowed(event, ms) {
    const now = performance.now();
    if ((cooldown.get(event) ?? -Infinity) + ms > now) return false;
    cooldown.set(event, now);
    return true;
  }

  socket.on('join', appearance => {
    if (player) return;
    if (players.size >= (socket.data.teacher ? 103 : 100)) { socket.emit('classroom:full'); return; }
    player = { id: socket.id, ...SPAWN, facing: 1, appearance: {...profile(appearance), role: Number(socket.data.teacher)} };
    lastMove = performance.now();
    players.set(socket.id, player);
    socket.emit('welcome', { players: [...players.values()], board, voice: false, campus: campus.snapshot(), classroom: policy() });
    socket.broadcast.emit('joined', player);
  });

  socket.on('appearance', value => {
    if (!player || !allowed('appearance', 350)) return;
    player.appearance = {...profile(value), role: Number(socket.data.teacher)};
    io.emit('appearance', { id: player.id, appearance: player.appearance });
  });

  socket.on('move', value => {
    if (!player || !Number.isFinite(value?.x) || !Number.isFinite(value?.y)) return;
    const now = performance.now();
    const elapsed = now - lastMove;
    if (elapsed < 32) return;
    lastMove = now;
    const target = { x: Math.max(0, Math.min(WIDTH, value.x)), y: Math.max(0, Math.min(HEIGHT, value.y)) };
    const limit = SPEED * Math.min(0.16, elapsed / 1000) + 3;
    const gap = distance(player, target);
    if (gap > limit + 24) {
      socket.emit('position', { x: player.x, y: player.y });
      return;
    }
    const scale = gap ? Math.min(1, limit / gap) : 1;
    const next = move(player, (target.x - player.x) * scale, (target.y - player.y) * scale);
    const facing = value.facing === -1 ? -1 : 1;
    if (player.avatarAction==='sit' && distance(player,next)>.1) {
      player.avatarAction='stand';
      io.emit('avatar:action',{id:player.id,action:'stand'});
    }
    const changed = distance(player,next) > .1 || player.facing !== facing;
    Object.assign(player, next, {facing});
    if (changed) moves.set(player.id, {id:player.id,...next,facing});
    if (distance(next, target) > 6) socket.emit('position', next);
  });

  socket.on('chat', value => {
    if (!player || (!socket.data.teacher && !chatOpen) || !allowed('chat', 650)) return;
    const text = clean(value, 200);
    if (text) io.emit('chat', { id: player.id, name: player.appearance.name, text });
  });

  socket.on('avatar:action', action => {
    if (!player || !['wave','jump','sit','stand'].includes(action) || !allowed('avatar',250)) return;
    if (action==='sit') player.avatarAction='sit';
    else player.avatarAction='stand';
    io.emit('avatar:action',{id:player.id,action});
  });
  socket.on('emote', index => {
    if (player && Number.isInteger(index) && EMOTES[index] && allowed('emote', 550)) {
      io.emit('emote', { id: player.id, index });
    }
  });

  function nearby(id) {
    return player && stations.some(item => item.id === id && canReach(player, item, REACH + 8));
  }

  socket.on('board', (value, reply) => {
    if (!socket.data.teacher || typeof value !== 'string' || !nearby('board') || !allowed('board', 450)) {
      if (typeof reply === 'function') reply(false);
      return;
    }
    board = { text: clean(value, 200), author: player.appearance.name, role: player.appearance.role };
    io.emit('board', board);
    if (typeof reply === 'function') reply(true);
  });

  socket.on('note', value => {
    const { id, note } = value ?? {};
    const keys = id === 'piano' ? 8 : id === 'drums' ? 4 : 0;
    if (!Number.isInteger(note) || note < 0 || note >= keys || !nearby(id) || !allowed('note', 65)) return;
    for (const listener of players.values()) {
      const range = distance(listener, player);
      if (listener !== player && range < HEARING) {
        io.to(listener.id).emit('note', { id, note, player: player.id, volume: 1 - range / HEARING });
      }
    }
  });

  socket.on('classroom:chat', (enabled) => {
    if (!player || !socket.data.teacher || typeof enabled !== 'boolean' || enabled === chatOpen || (enabled && !allowed('class-policy',400))) return;
    chatOpen = enabled;
    io.emit('classroom:policy', policy());
  });
  // Live microphones are disabled in the student pilot.


  socket.on('voice:signal', value => {
    if (!player || !voiceIds.has(player.id) || typeof value?.to !== 'string') return;
    const { to, description, candidate } = value;
    if (!voiceIds.has(to) || !voiceVolume(player, players.get(to)) ||
        !activePairs.get(player.id)?.some(peer => peer.id === to)) return;
    if (description && !candidate && allowed('voice-sdp:' + to, 120)) {
      const expected = player.id < to ? 'offer' : 'answer';
      if (description.type !== expected || typeof description.sdp !== 'string' || description.sdp.length > 7000) return;
      io.to(to).emit('voice:signal', { from: player.id, description: { type: expected, sdp: description.sdp } });
    } else if (candidate && !description && voiceIceAllowed(to)) {
      if (typeof candidate.candidate !== 'string' || candidate.candidate.length > 1000 ||
          (candidate.sdpMid != null && (typeof candidate.sdpMid !== 'string' || candidate.sdpMid.length > 20)) ||
          (candidate.sdpMLineIndex != null && candidate.sdpMLineIndex !== 0)) return;
      io.to(to).emit('voice:signal', { from: player.id, candidate: {
        candidate: candidate.candidate, sdpMid: candidate.sdpMid ?? null, sdpMLineIndex: candidate.sdpMLineIndex ?? null
      } });
    }
  });

  socket.on('disconnect', () => {
    if (!player) return;
    voiceIds.delete(player.id);
    players.delete(player.id);
    moves.delete(player.id);
    syncVoice();
    io.emit('left', { id: player.id, name: player.appearance.name });
  });
});

const port = Number(process.env.PORT || 3000);
server.listen(port, '0.0.0.0', () => console.log(`SchoolWorld พร้อมเล่นที่พอร์ต ${server.address().port}`));
