import { canReach, stations } from './public/world.js';

const SEED_TO_WATER_MS = 1800;
const WATER_TO_TREE_MS = 4000;
const TRACK = ['obby-1', 'obby-2', 'obby-3'];

export function createCampusActivities(io) {
  const active = new Map();
  let harvested = 0;

  function snapshot() {
    let sprouts = 0, trees = 0;
    for (const state of active.values()) {
      if (state.seed?.stage === 'sprout') sprouts++;
      if (state.seed?.stage === 'tree') trees++;
    }
    return {garden:{sprouts,trees,harvested}};
  }
  const publish = () => io.emit('campus:garden', snapshot().garden);
  const orchard = (state, now) => ({
    stage: state.seed?.stage || 'empty',
    waitMs: state.seed ? Math.max(0, state.seed.readyAt - now) : 0,
    reward: state.reward
  });
  const course = (state, now) => ({
    running: state.started !== null, next: state.next + 1,
    elapsed: state.started === null ? 0 : now - state.started,
    best: state.best, reward: state.reward
  });

  function bind(socket, getPlayer) {
    let lastAction = -Infinity;
    const state = {seed:null, started:null, next:0, best:null, reward:0};
    active.set(socket.id, state);
    socket.on('campus:action', (payload, reply) => {
      if (typeof reply !== 'function') return;
      const send = (result, data = {}) => reply({result,...data});
      if (!payload || typeof payload.id !== 'string' || typeof payload.action !== 'string') return send('invalid');
      const player = getPlayer();
      const station = stations.find(s => s.id === payload.id);
      if (!player || !station || !canReach(player, station)) return send('far');
      const now = performance.now();
      const {id, action} = payload;
      if (id !== 'garden' && id !== 'obby' && !TRACK.includes(id)) return send('invalid');
      if (now - lastAction < 140) return send('slow');
      lastAction = now;
      if (id === 'garden') {
        let result = 'ok', changed = false;
        if (action === 'plant' && !state.seed) {
          state.seed = {stage:'sprout',readyAt:now + SEED_TO_WATER_MS}; changed = true;
        } else if (action === 'water' && state.seed?.stage === 'sprout') {
          if (now < state.seed.readyAt) result = 'wait';
          else {
            state.seed = {stage:'tree',readyAt:now + WATER_TO_TREE_MS}; changed = true;
          }
        } else if (action === 'harvest' && state.seed?.stage === 'tree') {
          if (now < state.seed.readyAt) result = 'wait';
          else { state.seed = null; state.reward++; harvested++; changed = true; result = 'harvested'; }
        } else if (action !== 'view') result = 'invalid';
        if (changed) publish();
        return send(result, orchard(state, now));
      }
      let result = 'ok', time;
      if (action === 'start' && id === 'obby') {
        state.started = now; state.next = 0;
      } else if (action === 'check' && TRACK.includes(id)) {
        if (state.started === null) result = 'start-first';
        else if (TRACK[state.next] !== id) result = 'wrong-gate';
        else if (++state.next === TRACK.length) {
          time = now - state.started;
          state.best = Math.min(state.best ?? Infinity, time);
          state.started = null; state.next = 0; state.reward++;
          result = 'finish';
        } else result = 'checkpoint';
      } else if (action !== 'view') result = 'invalid';
      send(result, {...course(state, now), time});
    });
    socket.on('disconnect', () => {
      if (active.delete(socket.id) && state.seed) publish();
    });
  }
  return { bind, snapshot };
}
