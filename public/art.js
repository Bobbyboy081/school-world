import { TILE, WIDTH, HEIGHT, COLS, ROWS, rooms, roomAt, wallAt, fixtures, choices } from './world.js';

function box(ctx, x, y, w, h, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}
function oval(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}
function label(ctx, text, x, y, size = 15, color = '#614960') {
  ctx.font = `700 ${size}px Sarabun, "Noto Sans Thai", system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y);
}
const flowerColors = ['#f5a8bf', '#fff2ad', '#e9c6fc', '#fffcf1'];
function flower(ctx, x, y, i, size = 3) {
  oval(ctx, x + 2, y + 4, size + 1, size - 1, '#87b279');
  const color = flowerColors[i % flowerColors.length];
  for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) oval(ctx, x + dx, y + dy, size, size, color);
  oval(ctx, x, y, 1.6, 1.6, '#d59473');
}

export function makeGround() {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
    const x = col * TILE;
    const y = row * TILE;
    const n = (col * 119 + row * 57 + col * row * 17) % 113;
    const room = roomAt(x, y);
    const path = (col >= 22 && col <= 25 && row >= 15) ||
      (row >= 16 && row <= 17 && col >= 10 && col <= 37) ||
      (row >= 26 && row <= 29 && col >= 18 && col <= 40) ||
      (col >= 10 && col <= 11 && row >= 17 && row <= 23) ||
      (row >= 26 && row <= 29 && col >= 39 && col <= 87) ||
      (col >= 62 && col <= 65 && row >= 28 && row <= 46) ||
      (row >= 38 && row <= 40 && col >= 22 && col <= 76) ||
      (col >= 20 && col <= 22 && row >= 57 && row < 64) ||
      (row >= 38 && row <= 40 && col >= 76 && col <= 99) ||
      (col >= 95 && col <= 97 && row >= 40 && row <= 72) ||
      (row >= 67 && row <= 70 && col >= 85 && col <= 109);
    ctx.fillStyle = room?.color ?? (path ? ['#eddcbb', '#f2e2c4', '#f4e6cc'][n % 3] :
      (col >= 56 && col <= 78 && row >= 42 && row <= 58 ? ['#eddbb4','#f2e2bf','#e9d7b1','#f0dfbe'][n%4] : ['#cce3ab', '#cfe5af', '#c8dfa6', '#cfe4ab'][n % 4]));
    ctx.fillRect(x, y, TILE, TILE);
    if (wallAt(col, row)) {
      box(ctx, x, y, TILE, TILE, 2, '#bc8f88');
      box(ctx, x + 1, y + 2, 30, 20, 3, '#f6d9c8');
      box(ctx, x + 1, y + 4, 30, 3, 1, '#ffebdb');
      if (row === room.y && col % 4 === 2) box(ctx, x + 3, y + 8, 26, 11, 3, '#acd0d6');
    } else if (room) {
      ctx.fillStyle = '#9b6f6626';
      ctx.fillRect(x, y + 31, 32, 1);
      ctx.fillRect(x + (row % 2 ? 16 : 0), y, 1, 32);
    } else if (path) {
      box(ctx, x + 1, y + 1, 30, 30, 6, '#a78c7521');
      box(ctx, x + 2, y + 2, 28, 27, 5, '#fff2d4');
      oval(ctx, x + 7 + n % 13, y + 8, 2, 1, '#dbc6a4');
    } else if (n < 19) {
      flower(ctx, x + 9 + n % 7, y + 12, n, 2);
    } else if (n < 63) {
      box(ctx, x + 11, y + 17, 2, 5, 1, '#afd18f');
      box(ctx, x + 15, y + 15, 2, 6, 1, '#b3d496');
    }
  }
  box(ctx, 29 * TILE, 4.3 * TILE, 15 * TILE, 4.4 * TILE, 13, '#b49acc');
  box(ctx, 29 * TILE + 4, 4.3 * TILE, 15 * TILE - 8, 4.2 * TILE, 11, '#d4b9e4');
  for (const x of [29.7, 37.5, 43.2]) label(ctx, '♫', x * TILE, 6.4 * TILE, 24, '#9e7db8');
  box(ctx, 6.4 * TILE, 26 * TILE, 7.2 * TILE, 3.6 * TILE, 17, '#da9aad');
  box(ctx, 6.6 * TILE, 26.18 * TILE, 6.8 * TILE, 3.24 * TILE, 14, '#f4b9c7');
  for (const x of [7, 8, 9, 10, 11, 12, 13]) {
    label(ctx, '✦', x * TILE, 26.85 * TILE, 12, '#fff2e4');
    label(ctx, '✦', x * TILE, 29.05 * TILE, 12, '#fff2e4');
  }
  for (const r of rooms) sign(ctx, r.name, (r.x + r.w / 2) * TILE, (r.y - .35) * TILE);
  sign(ctx, 'ลานโรงเรียน', 24 * TILE, 20.35 * TILE);
  sign(ctx, 'สนามวิ่งด่าน', 69 * TILE, 42 * TILE);
  sign(ctx, 'ทางเดินแคมปัส', 46 * TILE, 28 * TILE);
  const k=TILE;
  for(const [x,y,w,h,fill,title] of [[99,33,16,13,'#8bc087','สนามฟุตบอล'],[102,49,14,12,'#8bb9b2','สนามแบดมินตัน'],[89,65,10,10,'#efd4af','กระโดดยาง'],[100,68,11,10,'#e6c8aa','ดีดลูกแก้ว']]) {
    box(ctx,x*k,y*k,w*k,h*k,15,fill);
    ctx.save();ctx.strokeStyle='#ffffe1';ctx.lineWidth=2;
    ctx.strokeRect(x*k+10,y*k+10,w*k-20,h*k-20);
    ctx.beginPath();
    if(x===99){ctx.moveTo((x+w/2)*k,y*k+10);ctx.lineTo((x+w/2)*k,(y+h)*k-10);ctx.moveTo((x+w/2)*k+38,(y+h/2)*k);ctx.arc((x+w/2)*k,(y+h/2)*k,38,0,Math.PI*2);}
    if(x===102){for(const d of [2,6,10]){ctx.moveTo(x*k+10,(y+d)*k);ctx.lineTo((x+w)*k-10,(y+d)*k);}}
    if(x===89){for(const d of [2,4,7]){ctx.moveTo(x*k+25,(y+d)*k);ctx.lineTo((x+w)*k-25,(y+d)*k);}}
    if(x===100){ctx.arc((x+w/2)*k,(y+h/2)*k,55,0,Math.PI*2);ctx.stroke();}
    ctx.stroke();ctx.restore();
    if(x===99){box(ctx,x*k-7,(y+4)*k,19,5*k,5,'#fff6de');box(ctx,(x+w)*k-11,(y+4)*k,19,5*k,5,'#fff6de');}
    if(x===102){box(ctx,(x+w/2)*k-2,y*k+10,4,h*k-20,1,'#585887');}
    sign(ctx,title,(x+w/2)*k,y*k-4);
  }
  sign(ctx,'สนามกีฬาโรงเรียน',96*TILE,37*TILE);
  return canvas;
}
function sign(ctx, text, x, y) {
  box(ctx, x - 60, y - 19, 120, 27, 10, '#82966f44');
  box(ctx, x - 60, y - 22, 120, 27, 10, '#fff6de');
  label(ctx, text, x, y - 3);
}

export function drawFixture(ctx, f, now, board, campus) {
  const { x, y, w, h } = f;
  ctx.save();
  ctx.translate(x, y);
  switch (f.type) {
    case 'garden':
      box(ctx,0,7,w,h-4,7,'#9e7454');
      box(ctx,3,9,w-6,h-12,5,'#785438');
      if (campus?.trees) {
        box(ctx,29,-7,6,25,2,'#916649');
        oval(ctx,32,-11,22,18,'#769e6a');
        oval(ctx,22,-17,12,9,'#9acb82');
        label(ctx, '🌳 '+campus.trees, w/2,-32,14);
      } else {
        oval(ctx,31,13,9,5,'#6c9a61');
        label(ctx, '🌱 '+(campus?.sprouts ?? 0), w/2,-6,14);
      }
      break;
    case 'sport':
      oval(ctx,16,21,20,9,'#53436830');
      box(ctx,-1,-8,34,34,8,'#fff3d9');
      label(ctx,{football:'⚽',badminton:'🏸',rope:'🤸',marbles:'🔵'}[f.id],16,16,20);
      break;
    case 'course':
      box(ctx,1,1,30,30,7,'#7863a8');
      box(ctx,3,3,26,23,6,'#c8b5eb');
      label(ctx, f.id==='obby'?'▶':f.id.at(-1),16,21,15);
      break;
    case 'hedge':
      box(ctx,0,2,w,h,10,'#8eb27b');
      box(ctx,2,0,w-4,h-7,8,'#a6c98e');
      break;
    case 'shelf':
      box(ctx,0,1,w,h,5,'#aa7f64');
      box(ctx,2,4,w-4,h-8,4,'#d9b087');
      for(let i=5;i<w-7;i+=8)box(ctx,i,6,5,h-14,1,flowerColors[i%4]);
      break;
    case 'tree':
      oval(ctx, 17, 26, 24, 10, '#7f9e6447');
      box(ctx, 11, 3, 11, 27, 4, '#9f775d');
      for (const [a, b, r, c] of [[16, 0, 22, '#83af7d'], [7, -9, 16, '#91bd86'],
        [25, -10, 16, '#9ac58b'], [16, -20, 16, '#a5cc92'], [10, -22, 7, '#bfdca1']]) oval(ctx, a, b, r, r * .79, c);
      for (const [a, b] of [[2, -5], [23, -20], [31, -3]]) oval(ctx, a, b, 2, 2, '#f6c6b5');
      break;
    case 'flowers':
      box(ctx, 0, 4, w, 26, 8, '#bb9276');
      box(ctx, 2, 4, w - 4, 20, 7, '#a9c58b');
      for (let i = 0; i < 6; i++) flower(ctx, 7 + i * 10, 11 + i % 2 * 7, i);
      break;
    case 'fountain':
      oval(ctx, w / 2, h / 2 + 12, 63, 47, '#81986c45');
      oval(ctx, w / 2, h / 2 + 3, 62, 49, '#b6a1aa');
      oval(ctx, w / 2, h / 2 - 3, 62, 47, '#f2dfe6');
      oval(ctx, w / 2, h / 2 - 3, 52, 37, '#8ecdd4');
      oval(ctx, w / 2, h / 2 - 3, 44, 29, '#a9dce0');
      box(ctx, 58, 42, 12, 21, 4, '#cfb9d3');
      oval(ctx, 64, 42, 21, 9, '#f8e5ec');
      oval(ctx, 64, 41, 16, 5, '#a4dfe4');
      for (let i = 0; i < 7; i++) {
        const phase = (now / 850 + i / 7) % 1;
        oval(ctx, 64 + Math.sin(i * 2.4) * 30 * phase, 41 + Math.cos(i * 2.4) * 25 * phase -
          21 * Math.sin(phase * Math.PI), 2.5, 2, '#f0ffff');
      }
      break;
    case 'board': {
      box(ctx, 0, -8, w, 42, 5, '#a67667');
      box(ctx, 5, -4, w - 10, 33, 4, '#4e766e');
      const snippet = Array.from(board.text);
      label(ctx, snippet.slice(0, 24).join('') + (snippet.length > 24 ? '…' : ''), w / 2, 16, 12, '#f8ffe6');
      box(ctx, w - 28, 25, 13, 3, 1, '#fff3c8');
      break;
    }
    case 'desk':
    case 'table':
    case 'bench':
      box(ctx, 2, 3, w - 4, h - 1, 6, '#a87968');
      box(ctx, 0, 0, w, h - 5, 6, '#dba983');
      box(ctx, 5, 4, w - 10, 3, 1, '#f4cdab');
      if (f.type === 'desk') {
        box(ctx, 13, 8, 16, 12, 2, '#fff2df');
        box(ctx, 16, 12, 10, 1, 0, '#b99ebd');
        box(ctx, 39, 8, 3, 13, 1, '#bb7c9b');
      }
      if (f.type === 'table') {
        oval(ctx, w / 2, h / 2, 16, 11, '#fff0e0');
        oval(ctx, w / 2, h / 2, 7, 7, '#c99d79');
      }
      break;
    case 'chair':
      box(ctx, 3, 0, w - 6, h, 4, '#ac8276');
      box(ctx, 5, 2, w - 10, h - 7, 3, '#ebc3ab');
      break;
    case 'sofa':
      box(ctx, 0, 0, w, h, 9, '#b7809f');
      box(ctx, 2, 0, w - 4, h - 7, 9, '#dca3bb');
      box(ctx, 10, 15, w - 20, h - 20, 5, '#edbace');
      box(ctx, 15, 9, 24, 18, 5, '#f7deb2');
      box(ctx, w - 39, 9, 24, 18, 5, '#f2d9eb');
      break;
    case 'plant':
      box(ctx, 6, 11, 20, 20, 6, '#cf947e');
      oval(ctx, 16, 8, 11, 7, '#80ab82');
      oval(ctx, 11, 3, 7, 10, '#a0c990');
      oval(ctx, 22, 2, 7, 11, '#8dbe8a');
      break;
    case 'piano':
      box(ctx, 7, 5, w - 15, h - 9, 21, '#4f3d5a');
      box(ctx, 12, 5, w - 25, h - 25, 17, '#706080');
      box(ctx, 25, 13, w - 50, 4, 2, '#a38ab0');
      box(ctx, 13, h - 32, w - 26, 20, 4, '#fff0e7');
      for (let i = 1; i < 13; i++) box(ctx, 13 + i * 7.8, h - 32, 1, 19, 0, '#a788a3');
      for (const i of [1, 2, 4, 5, 6, 8, 9, 11, 12]) box(ctx, 11 + i * 7.8, h - 32, 4, 11, 1, '#50425c');
      break;
    case 'drums':
      for (const [a, b, r, c] of [[62, 57, 26, '#af799f'], [35, 35, 17, '#d997aa'],
        [76, 27, 18, '#cf91ac'], [94, 57, 15, '#d393a4'], [18, 61, 15, '#ddb575'],
        [106, 23, 16, '#dcb579']]) {
        oval(ctx, a, b + 7, r, r * .67, '#8e6786');
        oval(ctx, a, b, r, r * .67, c);
        oval(ctx, a, b - 2, r - 4, r * .47, c === '#ddb575' || c === '#dcb579' ? '#f7dc92' : '#ffe8e8');
      }
      label(ctx, '♪', 62, 64, 18, '#ab7fa7');
      break;
  }
  ctx.restore();
}

export function drawCharacter(ctx, x, y, outfit, facing = 1, gait = 0, scale = 1) {
  const skin = choices.skin[outfit.skin];
  const hair = choices.hairColor[outfit.hairColor];
  const shirt = choices.shirtColor[outfit.shirtColor];
  const bottom = choices.bottom[outfit.bottom];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * facing, scale);
  oval(ctx, 0, 1, 15, 5, '#51364b36');
  const bob = Math.abs(gait) * 2;
  ctx.translate(0, -bob);
  box(ctx, -9, -10, 7, 10 + gait * 2, 3, bottom);
  box(ctx, 2, -10, 7, 10 - gait * 2, 3, bottom);
  box(ctx, -10, -3 + gait * 2, 8, 5, 2, '#5e495e');
  box(ctx, 2, -3 - gait * 2, 8, 5, 2, '#5e495e');
  oval(ctx, -10, -13 + gait * 2, 4, 5, skin);
  oval(ctx, 10, -13 - gait * 2, 4, 5, skin);
  box(ctx, -11, -23, 22, 15, outfit.shirt === 3 ? 4 : 7, shirt);
  if (outfit.shirt === 3) box(ctx, -12, -14, 24, 7, 3, shirt);
  if (outfit.shirt === 1) {
    box(ctx, -7, -21, 14, 5, 2, '#fff9f1');
    box(ctx, -2, -19, 4, 8, 2, '#9c6d98');
  }
  if (outfit.shirt === 2) {
    box(ctx, -6, -15, 12, 5, 2, '#ffffff55');
    for (const a of [-3, 2]) box(ctx, a, -21, 1, 7, 0, '#fff9ed');
  }
  if (outfit.hair === 2) for (const a of [-13, 13]) oval(ctx, a, -47, 7, 7, hair);
  if (outfit.hair === 1) box(ctx, -18, -44, 36, 26, 9, hair);
  if (outfit.hair === 4) for (let i = 0; i < 7; i++) {
    const angle = Math.PI + i * Math.PI / 6;
    oval(ctx, Math.cos(angle) * 14, -35 + Math.sin(angle) * 14, 6, 7, hair);
  }
  oval(ctx, 0, -36, 17, 15, hair);
  for (const a of [-14, 14]) oval(ctx, a, -31, 4, 5, skin);
  oval(ctx, 0, -33, 14, 12, skin);
  if (outfit.hair === 3) {
    ctx.save();
    ctx.rotate(-0.13);
    oval(ctx, 2, -43, 13, 6, hair);
    ctx.restore();
  } else {
    oval(ctx, -4, -43, 12, 6, hair);
    oval(ctx, 8, -43, 7, 5, hair);
    if (outfit.hair === 0) for (const a of [-8, -2, 4]) box(ctx, a, -44, 5, 7, 2, hair);
  }
  for (const a of [-6, 6]) {
    oval(ctx, a, -33, 1.9, 2.6, '#4b3445');
    oval(ctx, a + .4, -34, .65, .65, 'white');
  }
  for (const a of [-9, 9]) oval(ctx, a, -29, 2.7, 1.4, '#e98f9b9a');
  oval(ctx, 0, -27, 2, 1.1, '#925466');
  switch (outfit.accessory) {
    case 1:
      ctx.strokeStyle = '#674b6d';
      ctx.lineWidth = 1.2;
      for (const a of [-6, 6]) {
        ctx.beginPath();
        ctx.roundRect(a - 4.5, -37, 9, 8, 2);
        ctx.stroke();
      }
      box(ctx, -2, -34, 4, 1, 0, '#674b6d');
      break;
    case 2:
      box(ctx, -15, -53, 27, 12, 6, '#a4cad0');
      box(ctx, -15, -45, 35, 5, 2, '#76aab6');
      break;
    case 3:
      oval(ctx, 7, -47, 5, 4, '#f0a6bc');
      oval(ctx, 17, -47, 5, 4, '#f0a6bc');
      oval(ctx, 12, -47, 3, 3, '#d77e9f');
      break;
    case 4:
      ctx.beginPath();
      ctx.arc(0, -35, 17, Math.PI, 0);
      ctx.strokeStyle = '#8783be';
      ctx.lineWidth = 3;
      ctx.stroke();
      for (const a of [-19, 12]) box(ctx, a, -39, 7, 13, 3, '#9b93cd');
      break;
  }
  if (outfit.role) label(ctx, '★', 7, -13, 10, '#fff0a4');
  ctx.restore();
}

function lines(ctx, text, width) {
  const result = [''];
  for (const char of text) {
    const last = result.length - 1;
    if (ctx.measureText(result[last] + char).width <= width) result[last] += char;
    else result.push(char);
  }
  return result;
}
export function drawPlayer(ctx, player, now) {
  const { x, y, appearance, facing, gait, bubble, emote, music } = player;
  const age = Math.max(0, now - (player.avatarActionAt ?? now));
  const jump = player.avatarAction === 'jump' && age < 650 ? 34*Math.sin(Math.PI*age/650) : 0;
  const sitting = player.avatarAction === 'sit';
  if(jump>1) oval(ctx,x,y,13,4,'#453b4036');
  let visualY=y-jump;
  if(sitting){
    ctx.save();ctx.translate(x,y+1);ctx.scale(1,.73);
    drawCharacter(ctx,0,0,appearance,facing,0);ctx.restore();
    oval(ctx,x-6,y+2,7,3,'#65566f');oval(ctx,x+6,y+2,7,3,'#65566f');
    visualY+=10;
  } else drawCharacter(ctx,x,visualY,appearance,facing,jump>0?0:gait);
  if(player.avatarAction==='wave' && age<1150){
    const side=facing < 0 ? -1 : 1;
    ctx.save();ctx.translate(x+side*12,visualY-27);ctx.rotate(side*(.48+.36*Math.sin(age/75)));
    box(ctx,-3,-23,6,23,3,choices.skin[appearance.skin]);ctx.restore();
  }
  const badge = appearance.role ? '★ ครู' : 'นักเรียน';
  const title = appearance.name + ' · ' + badge;
  ctx.font = '700 12px system-ui, sans-serif';
  const w = ctx.measureText(title).width + 14;
  box(ctx, x - w / 2, visualY - 75, w, 18, 7, appearance.role ? '#ffedbf' : '#fffdf1');
  label(ctx, title, x, visualY - 62, 12);
  let head = visualY - 82;
  if (bubble?.until > now) {
    ctx.font = '700 13px system-ui, sans-serif';
    const rows = lines(ctx, bubble.text, 155);
    const bw = Math.max(...rows.map(row => ctx.measureText(row).width)) + 16;
    const bh = 17 * rows.length + 8;
    box(ctx, x - bw / 2, head - bh, bw, bh, 9, '#fffcf6');
    rows.forEach((row, i) => label(ctx, row, x, head - bh + 16 + i * 17, 13));
    head -= bh + 4;
  }
  for (const [item, dx] of [[emote, 0], [music, 20]]) {
    if (item?.until > now) {
      label(ctx, item.text, x + dx, head - 8 - (now - item.start) / 90, 22, '#8b5d9d');
    }
  }
}

export function drawScene(ctx, camera, ground, players, now, board, destination, station, campus) {
  const { x, y, w, h } = camera;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#cce3ab';
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(-x, -y);
  const sx=Math.max(0,Math.floor(x)), sy=Math.max(0,Math.floor(y));
  const sw=Math.min(ground.width-sx,Math.ceil(w+2)), sh=Math.min(ground.height-sy,Math.ceil(h+2));
  if(sw>0&&sh>0)ctx.drawImage(ground,sx,sy,sw,sh,sx,sy,sw,sh);
  if (destination) {
    oval(ctx, destination.x, destination.y, 8, 5, '#fff6dc');
    oval(ctx, destination.x, destination.y, 3, 2, '#a67bae');
  }
  const visible = item => item.x + (item.w || 0) > x - 160 && item.x < x + w + 160 &&
    item.y + (item.h || 0) > y - 100 && item.y < y + h + 200;
  const items = fixtures.filter(visible).map(item => ({ depth: item.y + item.h, item }));
  for (const player of players) if (visible(player)) items.push({ depth: player.y, player });
  items.sort((a, b) => a.depth - b.depth);
  for (const { item, player } of items) {
    if (item) drawFixture(ctx, item, now, board, campus);
    else drawPlayer(ctx, player, now);
  }
  if (station) {
    const cx = station.x + station.w / 2;
    const cy = station.y - 19;
    oval(ctx, cx, cy, 11, 11, '#fff5da');
    label(ctx, '✦', cx, cy + 5);
  }
  ctx.restore();
}
