import { COLS, ROWS, TILE, distance, stationDistance, REACH, canReach, walkable } from './world.js';

const neighbors = [[0, -1], [-1, 0], [1, 0], [0, 1]];
const center = (x, y) => ({ x: (x + .5) * TILE, y: (y + .5) * TILE });

function clearSegment(a, b) {
  const steps = Math.ceil(distance(a, b) / 5);
  for (let i = 1; i <= steps; i++) {
    if (!walkable(a.x + (b.x - a.x) * i / steps, a.y + (b.y - a.y) * i / steps)) return false;
  }
  return true;
}

export function pathTo(start, goal, station) {
  if (!station && walkable(goal.x, goal.y) && clearSegment(start, goal)) return [goal];
  const sx = Math.floor(start.x / TILE);
  const sy = Math.floor(start.y / TILE);
  const queue = [];
  const seen = new Set();
  for (const [dx, dy] of [[0, 0], ...neighbors, [-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    const x = sx + dx;
    const y = sy + dy;
    const point = center(x, y);
    if (clearSegment(start, point)) {
      queue.push({ x, y, point, previous: null });
      seen.add(y * COLS + x);
    }
  }
  let best;
  let bestDistance = Infinity;
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i];
    const gap = station ? stationDistance(node.point, station) : distance(node.point, goal);
    if (gap < bestDistance && (!station || canReach(node.point, station, Infinity))) {
      bestDistance = gap;
      best = node;
    }
    if (station ? canReach(node.point, station, REACH - 14) : clearSegment(node.point, goal)) {
      best = node;
      break;
    }
    for (const [dx, dy] of neighbors) {
      const x = node.x + dx;
      const y = node.y + dy;
      const index = y * COLS + x;
      const point = center(x, y);
      if (x >= 0 && x < COLS && y >= 0 && y < ROWS && !seen.has(index) && clearSegment(node.point, point)) {
        seen.add(index);
        queue.push({ x, y, point, previous: node });
      }
    }
  }
  const path = [];
  if (!station && best && clearSegment(best.point, goal)) path.push(goal);
  while (best) {
    path.push(best.point);
    best = best.previous;
  }
  return path.reverse();
}
