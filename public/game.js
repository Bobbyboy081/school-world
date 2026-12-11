import {
  WIDTH, HEIGHT, SPEED, SPAWN, EMOTES, choices, profile, clean,
  move, roomAt, stations, stationDistance, canReach, distance, TILE, campusLandmarks, outdoorArea
} from './world.js';
import { drawCharacter, drawScene, makeGround } from './art.js';
import { playSound, setMuted, unlockAudio } from './audio.js';
import { proximityVoice } from './voice.js';
import { setupLofi } from './lofi.js';
import { openCampusActivity } from './campus-activities.js';
import { setupAvatarActions } from './avatar-actions.js';
import { openSports } from './sports.js';
import { pathTo } from './navigation.js';

const $ = selector => document.querySelector(selector);
const canvas = $('#world');
const ctx = canvas.getContext('2d');
const ground = makeGround();
const preview = $('#preview');
const previewCtx = preview.getContext('2d');
const closet = $('#closet');
const activity = $('#activity');
const activityContent = $('#activity-content');
const profileForm = $('#profile-form');
const nameField = profileForm.elements.namedItem('name');
const chatInput = $('#message');
const connection = $('#connection');
const interact = $('#interact');
const locationLabel = $('#location');
const dress = $('#dress');
const players = new Map();
const keys = new Set();
const padKeys = new Map();
const camera = { x: 0, y: 0, w: 0, h: 0 };
const stationLabels = { board: 'กระดานดำ', piano: 'เปียโน', drums: 'กลอง', garden: 'ปลูกต้นไม้', obby: 'เริ่มวิ่งด่าน', 'obby-1': 'ด่านที่ 1', 'obby-2': 'ด่านที่ 2', 'obby-3': 'เส้นชัย', football:'เตะบอล', badminton:'ตีแบดมินตัน', rope:'กระโดดยาง', marbles:'ดีดลูกแก้ว' };
const sports = new Set(['football','badminton','rope','marbles']);
const storedProfile = 'schoolworld.profile';
let saved;
try {
  saved = JSON.parse(localStorage.getItem(storedProfile));
} catch { /* Private browsing may restrict storage. */ }
let appearance = profile(saved);
let entered = false;
let local;
let board = { text: '', author: '', role: 0 };
let station;
let activeStation;
let pendingStation;
let route = [];
let lastFrame = performance.now();
let lastSent = 0;
let lastPoint;
let campus;
let lastChat = -Infinity;
let muted = false;
let chatOpen = false;

const socket = window.io();
const lofi = setupLofi($('#lofi'));
const campusNav = $('#campus-nav');
campusLandmarks.forEach((entry,i)=>campusNav.add(new Option(entry.label, String(i))));
campusNav.addEventListener('change', () => {
  if (campusNav.value === '' || !local) return;
  const entry = campusLandmarks[Number(campusNav.value)];
  campusNav.value = '';
  if (!entry) return;
  const target = entry.id ? stations.find(item => item.id === entry.id) : undefined;
  const goal = target ? { x: target.x + target.w / 2, y: target.y + target.h / 2 } : {x:entry.x*TILE,y:entry.y*TILE};
  resetInput();
  route = pathTo(local, goal, target);
  pendingStation = target;
  canvas.focus();
});
socket.on('campus:garden', state => { campus = state; });

proximityVoice(socket, $('#proximity-voice'), $('#voice-status'));
const emit = (event, data, reply) => {
  if (socket.connected && local) socket.emit(event, data, reply);
};
const join = () => {
  if (socket.connected && entered) socket.emit('join', appearance);
};
setupAvatarActions({socket,send:emit,getLocal:()=>local,players,actions:$('#avatar-actions')});
socket.on('connect', join);
socket.on('disconnect', () => {
  if (entered) connection.hidden = false;
  local = undefined;
  players.clear();
  if (activity.open) activity.close();
  cancelRoute();
  renderRoster();
});
socket.on('connect_error', () => { if (entered) connection.hidden = false; });

function playerState(player) {
  return { ...player, target: { x: player.x, y: player.y }, gait: 0, avatarActionAt: performance.now() };
}
socket.on('welcome', state => {
  players.clear();
  for (const player of state.players) players.set(player.id, playerState(player));
  local = players.get(socket.id);
  if (!local) return;
  if (JSON.stringify(local.appearance) !== JSON.stringify(appearance)) emit('appearance', appearance);
  board = state.board;
  applyClassroom(state.classroom);
  campus = state.campus?.garden;
  lastPoint = undefined;
  connection.hidden = true;
  lastSent = 0;
  renderRoster();
});
function applyClassroom(policy) {
  chatOpen = policy?.chatOpen === true;
  const isTeacher = local?.appearance.role === 1;
  $('#classroom-chat').hidden = !isTeacher;
  $('#classroom-chat').textContent = chatOpen ? 'พักแชตนักเรียน' : 'เปิดแชตนักเรียน';
  chatInput.disabled = !isTeacher && !chatOpen;
  chatInput.placeholder = chatInput.disabled ? 'ครูยังไม่ได้เปิดแชต' : 'พิมพ์ข้อความ…';
  $('#chat-form button').disabled = chatInput.disabled;
}
socket.on('classroom:policy', applyClassroom);
socket.on('classroom:full', () => {connection.hidden=false;connection.textContent='ห้องเรียนเต็มแล้ว ลองใหม่เมื่อมีที่ว่าง';});
$('#classroom-chat').addEventListener('click', () => emit('classroom:chat', !chatOpen));
socket.on('joined', player => {
  players.set(player.id, playerState(player));
  addMessage(`${player.appearance.name} เข้าโรงเรียนแล้ว`);
  renderRoster();
});
socket.on('left', ({ id, name }) => {
  players.delete(id);
  addMessage(`${name} ออกจากโรงเรียนแล้ว`);
  renderRoster();
});
socket.on('appearance', ({ id, appearance: outfit }) => {
  const player = players.get(id);
  if (player) player.appearance = outfit;
  renderRoster();
});
function updateRemote({ id, x, y, facing }) {
  if (id === socket.id) return;
  const player = players.get(id);
  if (!player) return;
  player.target = { x, y };
  player.facing = facing;
}
socket.on('moved', updateRemote);
socket.on('moves', batch => { for (const point of batch) updateRemote(point); });
socket.on('position', point => {
  if (local) Object.assign(local, point);
});
socket.on('chat', ({ id, name, text }) => {
  addMessage(text, name);
  float(id, 'bubble', text, 5000);
});
socket.on('emote', ({ id, index }) => float(id, 'emote', EMOTES[index], 2400));
socket.on('note', ({ id, note, player, volume }) => {
  playSound(id, note, volume);
  float(player, 'music', '♫', 1800);
});
socket.on('board', value => {
  board = value;
  updateBoardCaption();
});

function float(id, kind, text, duration) {
  const player = players.get(id);
  if (!player) return;
  const start = performance.now();
  player[kind] = { text, start, until: start + duration };
}
function renderRoster() {
  const list = $('#roster');
  list.replaceChildren();
  $('#count').textContent = players.size;
  for (const { appearance: outfit } of players.values()) {
    const li = document.createElement('li');
    const role = document.createElement('span');
    role.className = outfit.role ? 'role teacher' : 'role';
    role.textContent = outfit.role ? '★ ครู' : 'นักเรียน';
    li.append(outfit.name, role);
    list.append(li);
  }
}
function addMessage(text, name) {
  const area = $('#messages');
  const follow = area.scrollHeight - area.scrollTop - area.clientHeight < 35;
  const row = document.createElement('p');
  if (name) {
    const author = document.createElement('strong');
    author.textContent = name + ' ';
    row.append(author);
  } else row.className = 'system';
  row.append(text);
  area.append(row);
  if (area.childElementCount > 80) area.firstElementChild.remove();
  if (follow) area.scrollTop = area.scrollHeight;
}
$('#chat-form').addEventListener('submit', event => {
  event.preventDefault();
  const now = performance.now();
  const text = clean(chatInput.value, 200);
  if (!text || !local || now - lastChat < 700) return;
  emit('chat', text);
  lastChat = now;
  chatInput.value = '';
});
const toggleChat = $('#toggle-chat');
function setChat(open) {
  $('#chat-body').hidden = !open;
  toggleChat.textContent = open ? 'ย่อแชต' : 'เปิดแชต';
  toggleChat.setAttribute('aria-expanded', open);
  if (open) {
    const messages = $('#messages');
    messages.scrollTop = messages.scrollHeight;
  }
}
if (matchMedia('(max-width: 640px)').matches) {
  setChat(false);
  $('#online').open = false;
}
toggleChat.addEventListener('click', () => setChat($('#chat-body').hidden));
const emoteNames = ['สวัสดี', 'หัวใจ', 'โน้ตเพลง', 'ฮ่าๆ', 'ปรบมือ'];
EMOTES.forEach((emoji, index) => {
  const button = document.createElement('button');
  button.textContent = emoji;
  button.title = emoteNames[index];
  button.setAttribute('aria-label', emoteNames[index]);
  button.addEventListener('click', () => emit('emote', index));
  $('#emotes').append(button);
});

const fieldLabels = {
  role: 'บทบาท', skin: 'สีผิว', hair: 'ทรงผม', hairColor: 'สีผม',
  shirt: 'เสื้อ', shirtColor: 'สีเสื้อ', bottom: 'สีท่อนล่าง', accessory: 'เครื่องประดับ'
};
const colorLabels = {
  skin: ['ครีม', 'พีช', 'น้ำผึ้ง', 'แทน', 'โกโก้'],
  hairColor: ['ดำพลัม', 'น้ำตาล', 'ทองแดง', 'ทอง', 'ม่วง'],
  shirtColor: ['ชมพู', 'มิ้นต์', 'ฟ้า', 'ส้ม', 'ม่วง', 'ครีม'],
  bottom: ['กรมท่า', 'น้ำตาล', 'เขียว', 'ชมพู', 'ม่วง']
};
for (const [key, values] of Object.entries(choices)) {
  const label = document.createElement('label');
  const select = document.createElement('select');
  select.name = key;
  values.forEach((value, index) => select.add(new Option(colorLabels[key]?.[index] ?? value, index)));
  label.append(fieldLabels[key], select);
  if (key === 'role') label.hidden = true;
  $('#choices').append(label);
}
function readProfile() {
  return profile({
    name: nameField.value,
    ...Object.fromEntries(Object.keys(choices).map(key => [key, Number(profileForm.elements.namedItem(key).value)]))
  });
}
function updatePreview() {
  previewCtx.clearRect(0, 0, preview.width, preview.height);
  drawCharacter(previewCtx, 120, 172, readProfile(), 1, 0, 2.55);
}
function openCloset() {
  resetInput();
  nameField.value = saved || entered ? appearance.name : '';
  for (const key of Object.keys(choices)) profileForm.elements.namedItem(key).value = appearance[key];
  $('#save-profile').textContent = entered ? 'บันทึกชุด ✦' : 'เข้าโรงเรียน →';
  $('#close-closet').hidden = !entered;
  closet.showModal();
  updatePreview();
}
profileForm.addEventListener('input', updatePreview);
profileForm.addEventListener('submit', event => {
  event.preventDefault();
  appearance = readProfile();
  try { localStorage.setItem(storedProfile, JSON.stringify(appearance)); } catch { /* Keep the session outfit. */ }
  if (entered && local) {
    local.appearance = appearance;
    renderRoster();
    emit('appearance', appearance);
  } else {
    entered = true;
    // Submitting "เข้าโรงเรียน" is a user gesture, so the music may start here.
    lofi?.start({ auto: true });
    dress.disabled = false;
    connection.hidden = false;
    join();
  }
  closet.close();
  canvas.focus();
});
closet.addEventListener('cancel', event => { if (!entered) event.preventDefault(); });
dress.addEventListener('click', openCloset);
$('#close-closet').addEventListener('click', () => closet.close());

document.addEventListener('pointerdown', unlockAudio, { passive: true });
document.addEventListener('keydown', unlockAudio);
$('#sound').addEventListener('click', event => {
  muted = !muted;
  setMuted(muted);
  lofi?.setMuted(muted);
  event.currentTarget.setAttribute('aria-pressed', muted);
  event.currentTarget.replaceChildren(muted ? '♪ ' : '♫ ', Object.assign(document.createElement('span'), {
    textContent: muted ? 'เปิดเสียง' : 'ปิดเสียง'
  }));
  event.currentTarget.setAttribute('aria-label', muted ? 'เปิดเสียง' : 'ปิดเสียง');
});
$('#sound').setAttribute('aria-label', 'ปิดเสียง');

function updateBoardCaption() {
  const caption = activityContent.querySelector('#board-current');
  if (!caption) return;
  caption.textContent = board.author ? `${board.role ? '★ ครู ' : ''}${board.author} · ${board.text}` : board.text;
  const editor = activityContent.querySelector('textarea');
  if (editor && !editor.dataset.edited) editor.value = board.text;
}
function openStation(item) {
  if (!local || !item || !canReach(local, item) || activity.open) return;
  resetInput();
  activeStation = item;
  $('#activity-title').textContent = stationLabels[item.id];
  activityContent.replaceChildren();
  if (sports.has(item.id)) {
    activity.showModal();
    openSports({id:item.id,content:activityContent,close:()=>activity.close()});
    return;
  }
  if (item.id === 'garden' || item.id.startsWith('obby')) {
    activity.showModal();
    openCampusActivity({item,content:activityContent,socket,close:()=>activity.close()});
    return;
  }
  if (item.id === 'board') {
    const caption = document.createElement('p');
    caption.id = 'board-current';
    caption.setAttribute('aria-live', 'polite');
    if (local.appearance.role !== 1) {
      activityContent.append(caption);
      updateBoardCaption();
      activity.showModal();
      return;
    }
    const form = document.createElement('form');
    const editor = document.createElement('textarea');
    editor.maxLength = 200;
    editor.setAttribute('aria-label', 'ข้อความบนกระดาน');
    editor.addEventListener('input', () => { editor.dataset.edited = 'true'; });
    const save = document.createElement('button');
    save.className = 'button primary submit';
    save.textContent = 'เขียนบนกระดาน';
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    form.append(editor, save, status);
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!socket.connected || !local) return;
      save.disabled = true;
      socket.timeout(2000).emit('board', editor.value, (error, ok) => {
        save.disabled = false;
        if (error || !ok) status.textContent = 'ยังบันทึกไม่ได้ ลองอีกครั้งนะ';
        else if (activeStation === item && activityContent.contains(form)) activity.close();
      });
    });
    activityContent.append(caption, form);
    updateBoardCaption();
  } else {
    const controls = document.createElement('div');
    controls.className = item.id === 'piano' ? 'keys' : 'keys drums';
    const labels = item.id === 'piano' ? ['โด', 'เร', 'มี', 'ฟา', 'ซอล', 'ลา', 'ที', 'โด′'] : ['กระเดื่อง', 'สแนร์', 'ฉาบ', 'ทอม'];
    labels.forEach((label, note) => {
      const button = document.createElement('button');
      button.textContent = label;
      button.addEventListener('click', () => {
        playSound(item.id, note);
        if (local) float(local.id, 'music', '♫', 1800);
        emit('note', { id: item.id, note });
        button.classList.add('active');
        setTimeout(() => button.classList.remove('active'), 130);
      });
      controls.append(button);
    });
    activityContent.append(controls);
  }
  activity.showModal();
}
$('#close-activity').addEventListener('click', () => activity.close());
activity.addEventListener('close', () => {
  activeStation = undefined;
  canvas.focus();
});
interact.addEventListener('click', () => openStation(station));

const directions = new Map([
  ['w', 'ArrowUp'], ['a', 'ArrowLeft'], ['s', 'ArrowDown'], ['d', 'ArrowRight'],
  ...['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'].map(key => [key, key])
]);
function cancelRoute() {
  route = [];
  pendingStation = undefined;
}
function resetInput() {
  keys.clear();
  padKeys.clear();
  cancelRoute();
}
window.addEventListener('keydown', event => {
  if (closet.open || activity.open || event.target.closest?.('input, textarea, select, [contenteditable]')) return;
  if (event.code === 'KeyE' && !event.repeat && station) {
    event.preventDefault();
    openStation(station);
  }
  const direction = directions.get(event.key) ?? directions.get(event.code.replace(/^Key/, '').toLowerCase());
  if (!direction) return;
  event.preventDefault();
  keys.add(event.code || event.key);
  cancelRoute();
});
window.addEventListener('keyup', event => keys.delete(event.code || event.key));
window.addEventListener('blur', resetInput);
document.addEventListener('visibilitychange', () => { if (document.hidden) resetInput(); });
chatInput.addEventListener('focus', resetInput);
for (const button of document.querySelectorAll('#pad button')) {
  button.addEventListener('pointerdown', event => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    padKeys.set(event.pointerId, button.dataset.key);
    cancelRoute();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(type, event => padKeys.delete(event.pointerId));
  }
}
canvas.addEventListener('pointerdown', event => {
  if (!local || (event.pointerType === 'mouse' && event.button !== 0)) return;
  const rect = canvas.getBoundingClientRect();
  const goal = { x: event.clientX - rect.left + camera.x, y: event.clientY - rect.top + camera.y };
  const target = stations.find(item => stationDistance({ x: goal.x, y: goal.y + 8 }, item) < 12);
  resetInput();
  if (target && canReach(local, target)) openStation(target);
  else {
    route = pathTo(local, goal, target);
    pendingStation = target;
  }
});

function updateMovement(dt, now) {
  if (!local) return;
  const before = { x: local.x, y: local.y };
  const pressed = new Set(padKeys.values());
  for (const key of keys) pressed.add(directions.get(key) ?? directions.get(key.replace(/^Key/, '').toLowerCase()));
  let dx = Number(pressed.has('ArrowRight')) - Number(pressed.has('ArrowLeft'));
  let dy = Number(pressed.has('ArrowDown')) - Number(pressed.has('ArrowUp'));
  if (route.length) {
    dx = route[0].x - local.x;
    dy = route[0].y - local.y;
  }
  const length = Math.hypot(dx, dy);
  if (length) {
    const step = route.length ? Math.min(length, SPEED * dt) : SPEED * dt;
    Object.assign(local, move(local, dx / length * step, dy / length * step));
    if (dx) local.facing = Math.sign(dx);
    if (local.avatarAction==='sit' && distance(before,local)>.1) local.avatarAction='stand';
  }
  if (route.length && distance(local, route[0]) < 1) route.shift();
  if (route.length && length > 1 && distance(before, local) < .001 && dt > 0) cancelRoute();
  local.gait = distance(before, local) > .01 ? Math.sin(now / 74) : 0;
  if (now - lastSent >= 60 && (!lastPoint || distance(lastPoint,local) > .4 || lastPoint.facing !== local.facing || now-lastSent > 500)) {
    lastSent = now;
    lastPoint = {x:local.x,y:local.y,facing:local.facing};
    socket.volatile.emit('move', lastPoint);
  }
  if (pendingStation && !route.length) {
    const item = pendingStation;
    pendingStation = undefined;
    openStation(item);
  }
  const nearby = stations.filter(item => canReach(local, item))
    .sort((a, b) => stationDistance(local, a) - stationDistance(local, b))[0];
  if (nearby !== station || interact.hidden === Boolean(nearby)) {
    station = nearby;
    interact.hidden = !station;
    if (station) interact.textContent = stationLabels[station.id] + (matchMedia('(pointer: coarse)').matches ? ' ✦' : ' · E');
  }
  const room = roomAt(local.x, local.y)?.name ?? outdoorArea(local.x, local.y);
  if (locationLabel.textContent !== room) locationLabel.textContent = room;
}
function resize() {
  const { width, height } = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  if (camera.w === width && camera.h === height && camera.dpr === dpr) return;
  camera.w = width;
  camera.h = height;
  camera.dpr = dpr;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
new ResizeObserver(resize).observe(canvas);
function centerCamera(point, size, mapSize) {
  return mapSize <= size ? (mapSize - size) / 2 : Math.min(mapSize - size, Math.max(0, point - size / 2));
}
function frame(now) {
  const dt = Math.min(.05, (now - lastFrame) / 1000);
  lastFrame = now;
  updateMovement(dt, now);
  for (const player of players.values()) {
    if (player === local) continue;
    const gap = distance(player, player.target);
    const blend = gap > 130 ? 1 : 1 - Math.exp(-dt * 15);
    player.x += (player.target.x - player.x) * blend;
    player.y += (player.target.y - player.y) * blend;
    player.gait = gap > 1 ? Math.sin(now / 74) : 0;
  }
  const focus = local ?? SPAWN;
  camera.x = centerCamera(focus.x, camera.w, WIDTH);
  camera.y = centerCamera(focus.y, camera.h, HEIGHT);
  if (camera.w && camera.h) {
    drawScene(ctx, camera, ground, players.values(), now, board, route.at(-1), local && station, campus);
  }
  requestAnimationFrame(frame);
}
openCloset();
requestAnimationFrame(frame);
