const offLabel = '🎙 เปิดคุยใกล้';
export function proximityVoice(socket, button, status) {
  const peers = new Map();
  let context, stream, generation = 0, ready = false;
  const label = text => { status.textContent = text; status.hidden = !text; };
  const update = () => {
    button.disabled = !ready;
    button.setAttribute('aria-pressed', String(Boolean(stream)));
    button.textContent = stream ? '🎙 ปิดไมค์' : offLabel;
  };
  const close = id => {
    const p = peers.get(id);
    if (!p) return;
    peers.delete(id);
    p.pc.close();
    p.source?.disconnect();
    p.gain?.disconnect();
  };
  const stop = () => {
    generation++;
    if (stream && socket.connected) socket.emit('voice:active', false);
    stream?.getTracks().forEach(track => track.stop());
    stream = undefined;
    for (const id of peers.keys()) close(id);
    label(''); update();
  };
  const signal = (id, data) => socket.emit('voice:signal', { to: id, ...data });
  function peer(id) {
    if (!stream) return;
    if (peers.has(id)) return peers.get(id);
    const pc = new RTCPeerConnection({iceServers: []});
    const p = { pc, pending: [], queue: Promise.resolve(), volume: 0 };
    peers.set(id, p);
    for (const track of stream.getAudioTracks()) pc.addTrack(track, stream);
    pc.onicecandidate = ({candidate}) => { if (candidate && peers.get(id) === p) signal(id, {candidate: candidate.toJSON()}); };
    pc.ontrack = ({track, streams}) => {
      if (peers.get(id) !== p || p.source) return;
      p.remote = streams[0] ?? new MediaStream([track]);
      p.source = context.createMediaStreamSource(p.remote);
      p.gain = context.createGain();
      p.gain.gain.value = p.volume;
      p.source.connect(p.gain).connect(context.destination);
    };
    if (socket.id < id) {
      p.queue = (async () => {
        await pc.setLocalDescription(await pc.createOffer());
        if (peers.get(id) === p) signal(id, {description: pc.localDescription.toJSON()});
      })().catch(() => close(id));
    }
    return p;
  }
  socket.on('welcome', state => { ready = state.voice === true; update(); });
  socket.on('disconnect', () => { ready = false; stop(); });
  socket.on('voice:peers', list => {
    if (!stream) return;
    const current = new Set(list.map(x => x.id));
    for (const id of peers.keys()) if (!current.has(id)) close(id);
    for (const {id, volume} of list) {
      const p = peer(id);
      if (!p) continue;
      p.volume = volume;
      p.gain?.gain.setTargetAtTime(volume, context.currentTime, 0.07);
    }
    label(list.length ? 'คุยได้ใกล้ ๆ ' + list.length + ' คน' : 'เปิดไมค์ · ยังไม่มีเพื่อนใกล้ ๆ');
  });
  socket.on('voice:signal', ({from, description, candidate}) => {
    if (!stream) return;
    const p = peer(from);
    if (!p) return;
    p.queue = p.queue.then(async () => {
      if (peers.get(from) !== p) return;
      const pc = p.pc;
      if (description) {
        await pc.setRemoteDescription(description);
        for (const next of p.pending.splice(0)) await pc.addIceCandidate(next).catch(() => {});
        if (description.type === 'offer') {
          await pc.setLocalDescription(await pc.createAnswer());
          if (peers.get(from) === p) signal(from, {description: pc.localDescription.toJSON()});
        }
      } else if (candidate) {
        if (pc.remoteDescription) await pc.addIceCandidate(candidate).catch(() => {});
        else if (p.pending.length < 48) p.pending.push(candidate);
      }
    }).catch(() => close(from));
  });
  button.addEventListener('click', async () => {
    if (stream) return stop();
    if (!ready || !socket.connected) return;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) return label('ไมค์ต้องใช้ลิงก์ HTTPS หรือเปิดจาก localhost');
    if (!window.RTCPeerConnection || !(window.AudioContext || window.webkitAudioContext)) return label('เบราว์เซอร์นี้ยังไม่รองรับคุยด้วยเสียง');
    const version = ++generation;
    button.disabled = true;
    label('กำลังขออนุญาตไมค์…');
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      context ??= new Audio();
      await context.resume();
      const input = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true, noiseSuppression:true},video:false});
      if (generation !== version || !ready || !socket.connected) {
        input.getTracks().forEach(track => track.stop());
        return;
      }
      stream = input;
      for (const track of input.getTracks()) track.addEventListener('ended', stop, {once:true});
      socket.emit('voice:active', true);
      label('เปิดไมค์ · กำลังหาเพื่อนใกล้ ๆ');
    } catch (err) {
      if (generation === version) label(err.name === 'NotAllowedError' ? 'ยังไม่ได้อนุญาตไมค์ เปิดสิทธิ์ในเบราว์เซอร์แล้วลองใหม่' : 'เปิดไมค์ไม่สำเร็จ ลองเช็กไมค์แล้วกดใหม่');
    } finally { if (generation === version) update(); }
  });
  window.addEventListener('pagehide', stop);
  update();
}
