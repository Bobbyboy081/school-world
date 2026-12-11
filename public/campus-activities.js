const controls = {
  'far':'ขยับเข้าใกล้จุดกิจกรรมก่อนนะ',
  'slow':'รอจังหวะนิดนึงแล้วกดใหม่',
  'wait':'ต้นไม้กำลังโต รออีกนิด',
  'invalid':'ลองเลือกกิจกรรมใหม่อีกครั้ง',
  'start-first':'กลับไปกดเริ่มที่ป้ายสนามก่อน',
  'harvested':'เก็บเกี่ยวสำเร็จ ได้ดาว 1 ดวง!',
  'checkpoint':'ผ่านด่านแล้ว ไปด่านถัดไป!',
  'wrong-gate':'ยังไม่ใช่จุดถัดไป ดูเลขด่านอีกทีนะ'
};
const seconds = ms => Math.max(0, ms / 1000).toFixed(1);
export function openCampusActivity({item, content, socket, close}) {
  const garden = item.id === 'garden';
  const start = item.id === 'obby';
  const gate = Number(item.id.split('-')[1]);
  const copy = document.createElement('p');
  copy.textContent = garden
    ? 'ปลูกต้นไม้ รดน้ำ แล้วเก็บผลเพื่อรับดาวของตัวเอง 🌱'
    : start ? 'เริ่มจับเวลาแล้วเดินหาธง ① ② ③ ตามลำดับ แตะป้ายเมื่อไปถึงแต่ละด่าน'
      : 'จุดเช็กพอยต์ ' + gate + ' · แตะลงชื่อเมื่อวิ่งมาถึง';
  const status = document.createElement('p');
  status.setAttribute('role','status');
  const reward = document.createElement('p');
  const button = document.createElement('button');
  button.className = 'button primary submit';
  button.type = 'button';
  button.textContent = 'กำลังโหลด…';
  button.disabled = true;
  content.append(copy, status, reward, button);
  let action = 'view', refresh;
  function render(value) {
    if (!content.contains(button)) return;
    clearTimeout(refresh);
    if (typeof value.reward === 'number') reward.textContent = 'ดาวกิจกรรมของฉัน ★ ' + value.reward;
    if (value.result === 'finish') status.textContent = 'เข้าเส้นชัย! ' + seconds(value.time) + ' วิ · ได้ดาว 1 ดวง';
    else if (value.result && value.result !== 'ok') status.textContent = controls[value.result] || '';
    else if (garden) status.textContent = value.waitMs > 0 ? 'อีกประมาณ ' + Math.ceil(value.waitMs / 1000) + ' วิ' : '';
    else if (value.running) status.textContent = 'กำลังวิ่ง · จุดถัดไป #' + value.next;
    else if (value.best != null) status.textContent = 'สถิติดีที่สุด ' + seconds(value.best) + ' วิ';
    else status.textContent = '';
    if (garden && value.stage) {
      action = value.stage === 'empty' ? 'plant' : value.stage === 'sprout' ? 'water' : 'harvest';
      button.textContent = ({plant:'🌱 ปลูกเมล็ด',water:'💧 รดน้ำ',harvest:'🌳 เก็บเกี่ยว'})[action];
      if (value.waitMs > 0) {
        button.disabled = true;
        refresh = setTimeout(() => {
          if (content.contains(button) && content.closest('dialog')?.open) request('view');
        }, Math.max(160,value.waitMs + 30));
        return;
      }
    } else if (!garden) {
      action = start ? 'start' : 'check';
      button.textContent = start ? '🏁 เริ่มจับเวลา' : '✓ ลงชื่อด่าน ' + gate;
    } else {
      action = 'view';
      button.textContent = 'ลองใหม่';
    }
    button.disabled = false;
  }
  function request(next) {
    button.disabled = true;
    if (!socket.connected) {
      status.textContent = 'ขาดการเชื่อมต่อ · ลองใหม่อีกครั้ง';
      button.disabled = false;
      return;
    }
    socket.timeout(2500).emit('campus:action', {id:item.id,action:next}, (err, value) => {
      if (!content.contains(button)) return;
      if (err || !value) {
        status.textContent = 'ยังเชื่อมต่อกิจกรรมไม่ได้';
        button.textContent = 'ลองใหม่'; button.disabled = false;
      } else {
        render(value);
        if ((next === 'start' && value.result === 'ok') || value.result === 'checkpoint') close?.();
      }
    });
  }
  button.addEventListener('click', () => request(action));
  request('view');
}
