export const TILE = 32;
export const COLS = 118;
export const ROWS = 82;
export const WIDTH = COLS * TILE;
export const HEIGHT = ROWS * TILE;
export const SPEED = 175;
export const SPAWN = { x: 24 * TILE, y: 31 * TILE };
export const HEARING = 300;
export const REACH = 103;
export const EMOTES = ['👋', '❤️', '🎵', '😂', '👏'];

export const choices = {
  role: ['นักเรียน', 'ครู'],
  skin: ['#ffe1c1', '#f4c49e', '#d99c73', '#ac7050', '#774a38'],
  hair: ['หน้าม้า', 'บ๊อบ', 'จุกคู่', 'ปัดข้าง', 'หยิกฟู'],
  hairColor: ['#473344', '#795043', '#ad694c', '#e6ab61', '#875f9c'],
  shirt: ['เสื้อยืด', 'ชุดนักเรียน', 'ฮู้ดดี้', 'ชุดกระโปรง'],
  shirtColor: ['#d38cac', '#82bcb3', '#8fa6de', '#e9ae74', '#aa92cf', '#f4eee3'],
  bottom: ['#626188', '#786453', '#58958c', '#bf7793', '#ac9ac9'],
  accessory: ['ไม่ใส่', 'แว่นตา', 'หมวก', 'โบว์', 'หูฟัง']
};

export function profile(input = {}) {
  input ??= {};
  const name = clean(input.name, 16) || 'เพื่อนใหม่';
  return { name, ...Object.fromEntries(Object.entries(choices).map(([key, values]) => {
    const index = input[key];
    return [key, Number.isInteger(index) && index >= 0 && index < values.length ? index : 0];
  })) };
}

export function clean(value, limit) {
  if (typeof value !== 'string') return '';
  return Array.from(value.replace(/[\p{Cc}\p{Bidi_Control}]/gu, ' ').trim()).slice(0, limit).join('');
}

export const rooms = [
  { name: 'ห้องเรียน', x: 3, y: 3, w: 17, h: 13, door: 11, color: '#efcfa8' },
  { name: 'ห้องดนตรี', x: 28, y: 3, w: 17, h: 13, door: 36, color: '#dec9e8' },
  { name: 'มุมนั่งเล่น', x: 3, y: 22, w: 14, h: 11, door: 10, color: '#f2d0bc' }
];

export const zones = [
  { name: 'สวนโรงเรียน', x: 51, y: 7, w: 29, h: 24, door: 64, color: '#dae5c2' },
  { name: 'ห้องสมุด', x: 81, y: 11, w: 12, h: 17, door: 86, color: '#efdbba' },
  { name: 'โรงอาหาร', x: 9, y: 41, w: 25, h: 19, door: 20, color: '#f4d9cb' }
];
rooms.push(...zones);
export const campusLandmarks = [
  { label: 'ลานโรงเรียน', x: 24.5, y: 31.5 },
  { label: 'ห้องดนตรี', id: 'piano' },
  { label: 'สวนปลูกต้นไม้', id: 'garden' },
  { label: 'สนามวิ่งด่าน', id: 'obby' },
  { label: 'ห้องสมุด', x: 86.5, y: 22.5 },
  { label: 'โรงอาหาร', x: 20.5, y: 55.5 },
  { label: '⚽ สนามฟุตบอล', id: 'football' },
  { label: '🏸 สนามแบดมินตัน', id: 'badminton' },
  { label: '🤸 ลานกระโดดยาง', id: 'rope' },
  { label: '🔵 ลานลูกแก้ว', id: 'marbles' }
];
export function outdoorArea(x, y) {
  if (x >= 95*TILE || y >= 64*TILE) return 'สนามกีฬาและลานเล่น';
  return x > 48*TILE && y > 38*TILE ? 'สนามวิ่งด่าน' : x > 47*TILE ? 'ทางเดินฝั่งสวน' : y > 39*TILE ? 'โซนโรงอาหาร' : 'ลานโรงเรียน';
}
const fixtures = [];
function place(type, x, y, w = 1, h = 1, id) {
  fixtures.push({ type, x: x * TILE, y: y * TILE, w: w * TILE, h: h * TILE, id });
}
place('board', 8, 4, 7, 1, 'board');
for (const y of [8, 11]) for (const x of [5, 10, 15]) {
  place('desk', x, y, 2, 1);
  place('chair', x + 0.5, y + 1, 1, 0.65);
}
place('piano', 30, 5, 4, 3, 'piano');
place('drums', 39, 5, 4, 3, 'drums');
place('sofa', 5, 24, 4, 1.5);
place('sofa', 11, 24, 4, 1.5);
place('table', 8, 27, 4, 1.5);
place('plant', 4, 30);
place('plant', 15, 30);
place('fountain', 22, 21, 4, 4);
place('bench', 19, 24, 2, 1);
place('bench', 27, 24, 2, 1);
for (const [x, y] of [[1, 8], [1, 18], [5, 18], [16, 18], [22, 6], [25, 9], [22, 13], [31, 19], [40, 19], [45, 23], [42, 31], [34, 31], [20, 32], [13, 34], [3, 34], [46, 9]]) place('tree', x, y);
for (const [x, y] of [[6, 19], [14, 19], [30, 21], [40, 22], [30, 30], [37, 31], [5, 34], [20, 27]]) place('flowers', x, y, 2, 1);
place('garden', 64, 24, 2, 1, 'garden');
for (const y of [11, 16, 21]) for (const x of [54, 60, 69, 75]) place('flowers', x, y, 2, 1);
for (const y of [14, 18, 22]) for (const x of [82, 90]) place('shelf', x, y, 2, 1);
for (const y of [46, 51]) for (const x of [12, 19, 26]) place('table', x, y, 4, 1.5);
place('course', 72, 48, 1, 1, 'obby');
place('course', 66, 46, 1, 1, 'obby-1');
place('course', 61, 50, 1, 1, 'obby-2');
place('course', 65, 55, 1, 1, 'obby-3');
for (const [x,y,w,h] of [[67,48,4,1],[63,48,1,5],[67,52,4,1],[61,53,3,1],[71,44,6,1],[57,43,2,6],[74,51,3,4],[70,56,4,1]]) place('hedge', x,y,w,h);
for (const [x,y] of [[46,36],[51,41],[57,35],[48,54],[36,52],[7,44],[3,58],[40,60],
[52,60],[61,59],[79,47],[84,43],[91,42],[89,53],[80,59],[95,36],[64,34],[76,35],[80,7],[89,6]]) place('tree', x,y);
place('sport', 105, 40, 1, 1, 'football');
place('sport', 110, 55, 1, 1, 'badminton');
place('sport', 93, 69, 1, 1, 'rope');
place('sport', 105, 74, 1, 1, 'marbles');
for (const [x,y] of [[99,31],[116,32],[95,47],[116,47],[98,59],[116,61],[88,65],[87,77],[113,78],[102,78],[115,68],[95,78],[116,80]]) place('tree',x,y);
for (const [x,y] of [[97,35],[97,42],[100,49],[111,62],[90,66],[100,75]]) place('bench',x,y,2,1);
export { fixtures };
export const stations = fixtures.filter(item => item.id);
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function stationDistance(point, item) {
  return Math.hypot(point.x - Math.max(item.x, Math.min(point.x, item.x + item.w)),
    point.y - Math.max(item.y, Math.min(point.y, item.y + item.h)));
}
export function roomAt(x, y) {
  return rooms.find(r => x >= r.x * TILE && x < (r.x + r.w) * TILE &&
    y >= r.y * TILE && y < (r.y + r.h) * TILE);
}
export function canReach(point, station, reach = REACH) {
  return roomAt(point.x, point.y) === roomAt(station.x, station.y) &&
    stationDistance(point, station) <= reach;
}
export function wallAt(x, y) {
  const room = roomAt(x * TILE, y * TILE);
  if (!room) return false;
  return x === room.x || x === room.x + room.w - 1 || y === room.y ||
    (y === room.y + room.h - 1 && (x < room.door || x > room.door + 1));
}

const RADIUS = 10;
const blocksByTile = new Map();
for (const f of fixtures) {
  if (f.type === 'course' || f.type === 'sport') continue;
  for (let tx=Math.floor((f.x-RADIUS)/TILE); tx<=Math.floor((f.x+f.w+RADIUS)/TILE); tx++)
    for (let ty=Math.floor((f.y-RADIUS)/TILE); ty<=Math.floor((f.y+f.h+RADIUS)/TILE); ty++) {
      const key=ty*COLS+tx;
      if (!blocksByTile.has(key)) blocksByTile.set(key, []);
      blocksByTile.get(key).push(f);
    }
}
export function walkable(x, y) {
  if (x < RADIUS || y < RADIUS || x > WIDTH - RADIUS || y > HEIGHT - RADIUS) return false;
  for (const tx of [Math.floor((x - RADIUS) / TILE), Math.floor((x + RADIUS) / TILE)]) {
    for (const ty of [Math.floor((y - RADIUS) / TILE), Math.floor((y + RADIUS) / TILE)]) {
      if (wallAt(tx, ty)) return false;
    }
  }
  return !(blocksByTile.get(Math.floor(y/TILE)*COLS+Math.floor(x/TILE)) ?? []).some(f => x + RADIUS > f.x && x - RADIUS < f.x + f.w &&
    y + RADIUS > f.y && y - RADIUS < f.y + f.h);
}

export function move(point, dx, dy) {
  let { x, y } = point;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 8));
  for (let i = 0; i < steps; i++) {
    if (walkable(x + dx / steps, y)) x += dx / steps;
    if (walkable(x, y + dy / steps)) y += dy / steps;
  }
  return { x, y };
}
