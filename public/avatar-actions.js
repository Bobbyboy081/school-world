const validActions = new Set(['wave', 'jump', 'sit', 'stand']);
const controls = [
  { key: 'wave', code: 'KeyH', shortcut: 'H', icon: '👋', label: 'โบกมือ' },
  { key: 'jump', code: 'Space', shortcut: 'Space', icon: '↑', label: 'กระโดด' },
  { key: 'sit', code: 'KeyX', shortcut: 'X', icon: '◒', label: 'นั่ง' }
];

export function setupAvatarActions({socket, send, getLocal, players, actions}) {
  if (!actions) return;
  const buttons = new Map();
  const refresh = () => {
    const local = socket.connected ? getLocal() : null;
    const sitting = local?.avatarAction === 'sit';
    for (const button of buttons.values()) button.disabled = !local;
    const sit = buttons.get('sit');
    if (sit) {
      sit.setAttribute('aria-pressed', String(sitting));
      sit.textContent = sitting ? '◓ ลุก' : '◒ นั่ง';
      sit.title = sitting ? 'ลุก (X)' : 'นั่ง (X)';
    }
  };
  function request(key) {
    const local = socket.connected && getLocal();
    if (!local || document.querySelector('dialog[open]')) return false;
    send('avatar:action', key === 'sit' && local.avatarAction === 'sit' ? 'stand' : key);
    return true;
  }
  for (const control of controls) {
    const {key, shortcut, icon, label} = control;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button quiet avatar-action';
    button.dataset.avatarAction = key;
    button.textContent = icon + ' ' + label;
    button.title = label + ' (' + shortcut + ')';
    button.setAttribute('aria-keyshortcuts', shortcut);
    if (key === 'sit') button.setAttribute('aria-label', 'นั่งหรือลุก');
    button.addEventListener('click', () => request(key));
    actions.append(button);
    buttons.set(key, button);
  }
  window.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.repeat || event.isComposing ||
        event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.target?.closest?.('input, textarea, select, [contenteditable], button, a, [role="button"], summary')) return;
    const control = controls.find(control => control.code === event.code);
    if (control && request(control.key)) event.preventDefault();
  });
  socket.on('avatar:action', ({id, action} = {}) => {
    if (!validActions.has(action)) return;
    const player = players.get(id);
    if (!player) return;
    player.avatarAction = action;
    player.avatarActionAt = performance.now();
    if (id === socket.id) refresh();
  });
  socket.on('welcome', () => queueMicrotask(refresh));
  socket.on('disconnect', () => queueMicrotask(refresh));
  refresh();
  return {refresh};
}
