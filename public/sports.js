const SPORTS = {
  football: { title:'ฟุตบอล · ดวลจุดโทษ', icon:'⚽', tint:'#d4e8bc', max:5, prompt:'ดูผู้รักษาประตูแล้วแตะเลือกมุมที่ว่าง', labels:['ยิงซ้าย','ยิงกลาง','ยิงขวา'] },
  badminton: { title:'แบดมินตัน · ตีโต้', icon:'🏸', tint:'#d9e5fb', max:8, prompt:'ดูว่าลูกมาทางไหน แล้วกดด้านนั้นตอนแถบถึงเขตสีเขียว', labels:['ตีซ้าย','ตีขวา'] },
  rope: { title:'กระโดดยาง · จับจังหวะ', icon:'👟', tint:'#fae3bd', max:8, prompt:'กดกระโดดเมื่อเข็มเข้าแถบเขียว ยางจะค่อย ๆ เร็วขึ้น', labels:['กระโดด!'] },
  marbles: { title:'ดีดลูกแก้ว · เข้าเป้า', icon:'🔮', tint:'#ebdef8', max:5, prompt:'เลือกเลนวงเป้า แล้วกดดีดให้แรงตรงกับช่วงสีเขียว', labels:['เลนซ้าย','เลนกลาง','เลนขวา','ดีด!'] }
};
const lanes = ['ซ้าย','กลาง','ขวา'];
const motion = (t, period) => 1 - Math.abs(((t / period) % 2) - 1);
function node(tag, text, styles = {}) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  Object.assign(el.style,styles);
  return el;
}
function goalCell(text, active) {
  return node('div',text,{
    textAlign:'center',padding:'8px 2px',minWidth:'0',borderRadius:'10px',
    border:'1px solid #ffffffaa',background:active?'#ffffffdf':'#ffffff52',
    fontSize:'clamp(14px, 4vw, 24px)',minHeight:'40px',display:'grid',placeItems:'center'
  });
}

export function openSports({id,content,close}) {
  const mode = SPORTS[id];
  if (!mode) return false;
  const dialog = content.closest('dialog');
  const screen=node('div','',{display:'grid',gap:'9px',maxWidth:'38rem',width:'100%',boxSizing:'border-box'});
  screen.setAttribute('aria-label', mode.title);
  const sub=node('p', mode.prompt, {margin:'0',color:'#534659',fontSize:'14px'});
  const scoreboard=node('p','',{margin:'0',fontWeight:'750',fontVariantNumeric:'tabular-nums'});
  const court=node('div','',{background:mode.tint,border:'1px solid #ffffff88',borderRadius:'14px',padding:'10px',display:'grid',gap:'8px'});
  const playfield=node('div','',{display:'grid',gap:'5px'});
  playfield.setAttribute('aria-hidden','true');
  const cue=node('div','',{fontWeight:'700',fontSize:'14px',textAlign:'center',minHeight:'20px',color:'#443349'});
  const meter=node('div','',{height:'15px',background:'#ffffffb0',borderRadius:'12px',position:'relative',overflow:'hidden'});
  const band=node('span','',{position:'absolute',top:'0',bottom:'0',background:'#83c79d'});
  const pin=node('span','',{position:'absolute',top:'0',bottom:'0',width:'4px',background:'#432953',borderRadius:'3px'});
  meter.setAttribute('aria-hidden','true');
  meter.append(band,pin);
  court.append(playfield,cue,meter);
  const result=node('p','',{minHeight:'22px',margin:'0',fontWeight:'650',fontSize:'14px'});
  result.setAttribute('role','status');
  result.setAttribute('aria-live','polite');
  const actions=node('div','',{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(90px,100%),1fr))',gap:'6px'});
  const footer=node('div','',{display:'flex',justifyContent:'space-between',gap:'6px'});
  const replay=node('button','เริ่มใหม่',{minHeight:'42px'});
  replay.type='button'; replay.className='button quiet'; replay.id='sports-replay';
  const done=node('button','กลับสนาม',{minHeight:'42px'});
  done.type='button'; done.className='button quiet'; done.addEventListener('click',()=>close?.());
  footer.append(replay,done);
  screen.append(node('strong',mode.icon+' '+mode.title),sub,scoreboard,court,result,actions,footer);
  content.replaceChildren(screen);
  let started=false, timer=0, startAt=0, round=0, score=0, streak=0, aim=1, target=0, power=.5, side=0, previousCue='', best=0, nextKickAt=0;
  let frameId=0;
  const fields = id==='rope' ? 1 : id==='badminton' ? 2 : 3;
  playfield.style.gridTemplateColumns='repeat('+fields+',minmax(0,1fr))';
  const cells=Array.from({length:fields},()=>goalCell('',false));
  playfield.append(...cells);
  const goal=(el,value,live)=>{if(el.textContent!==value)el.textContent=value;el.style.background=live?'#ffffffdf':'#ffffff52';};
  const controls=mode.labels.map((label,i)=>{
    const b=node('button',label,{minHeight:'46px',touchAction:'manipulation',whiteSpace:'normal'});
    b.className='button primary';b.type='button';b.dataset.sportAction=String(i);
    b.addEventListener('click',()=>act(i));
    actions.append(b);
    return b;
  });
  function advanceCue() {
    startAt=performance.now(); previousCue='';
    if (id==='badminton') side=(Math.random()*2)|0;
    if (id==='marbles') {
      target=(aim + 1 + ((Math.random()*2)|0))%3;
      power=.3+Math.random()*.48;
    }
  }
  function writeScore() {
    scoreboard.textContent = 'คะแนน ' + score + '/' + mode.max + ' · รอบ ' + Math.min(round+1,mode.max) + '/' + mode.max +
      (id==='rope' && streak>1 ? ' · คอมโบ ×'+streak : '');
  }
  function reset() {
    cancelAnimationFrame(frameId);
    round=0;score=0;streak=0;aim=1;started=true;nextKickAt=0;
    controls.forEach(x=>{x.disabled=false;});
    result.textContent='เริ่มได้!';
    replay.textContent='เริ่มใหม่';
    advanceCue();writeScore();draw(performance.now());frameId=requestAnimationFrame(tick);
  }
  function finish(ok, good, bad) {
    if (!started) return;
    round++;
    if (ok) {score++;streak++;} else streak=0;
    result.textContent=ok?good:bad;
    writeScore();
    if (round>=mode.max) {
      started=false;controls.forEach(x=>{x.disabled=true;});
      best=Math.max(best,score);
      cue.textContent='จบรอบ!';
      result.textContent=(ok?good:bad)+' · รวม '+score+'/'+mode.max+' คะแนน · ดีที่สุด '+best;
      replay.textContent='เล่นอีกครั้ง';
      return;
    }
    nextKickAt=performance.now()+250;
    advanceCue();
  }
  function phase(now) {
    const elapsed=Math.max(0,now-startAt);
    if(id==='football') {
      const pos=motion(elapsed,1380);
      return {pos,keeper:Math.min(2,Math.floor(pos*3)),low:0,high:0};
    }
    if(id==='badminton') return {pos:Math.min(1,elapsed/1900),low:.61,high:.83,elapsed,limit:1900};
    if(id==='rope') {
      const limit=1650-round*73;
      return {pos:Math.min(1,elapsed/limit),low:.65,high:.84,elapsed,limit};
    }
    return {pos:motion(elapsed,1030),low:power-.115,high:power+.115};
  }
  function draw(now) {
    if(!started) return;
    const p=phase(now);
    if(id==='football'){
      meter.hidden=true;
      cells.forEach((cell,i)=>goal(cell,p.keeper===i?'🧤':(i===1?'🥅':'⚪'),p.keeper!==i));
      const label='ผู้รักษาประตูอยู่ '+lanes[p.keeper];
      if(label!==previousCue)cue.textContent=previousCue=label;
    } else {
      meter.hidden=false;
      pin.style.left='calc('+ (p.pos*100) +'% - 2px)';
      band.style.left=p.low*100+'%';band.style.width=(p.high-p.low)*100+'%';
      if(id==='badminton'){
        cells.forEach((cell,i)=>goal(cell,i===side?'🏸 '+['ซ้าย','ขวา'][i]:['ซ้าย','ขวา'][i],i===side));
        if(!previousCue)cue.textContent=previousCue='ลูกมาทาง '+['ซ้าย','ขวา'][side];
      }else if(id==='rope'){
        goal(cells[0],p.pos>=p.low&&p.pos<=p.high?'⬆️ 👟 ⬆️':'👟 〰️',p.pos>=p.low&&p.pos<=p.high);
        if(!previousCue)cue.textContent=previousCue='รอให้เข็มเข้าเขตสีเขียว';
      }else{
        cells.forEach((cell,i)=>goal(cell,i===target?'🎯 '+lanes[i]:i===aim?'🔮 '+lanes[i]:lanes[i],i===aim));
        const label='เป้า: '+lanes[target]+' · เล็ง: '+lanes[aim];
        if(label!==previousCue)cue.textContent=previousCue=label;
      }
    }
  }
  function act(index) {
    if(!started)return;
    if(id==='marbles'&&index<3){aim=index;draw(performance.now());return;}
    const now=performance.now();
    if(now<nextKickAt)return;
    const p=phase(now), good=p.pos>=p.low&&p.pos<=p.high;
    if(id==='football')finish(index!==p.keeper,'⚽ เป็นประตู!','🧤 โดนเซฟ!');
    else if(id==='badminton')finish(index===side&&good,'🏸 ตีโต้สำเร็จ!','ลูกตก! ลองเล็งด้านและจังหวะใหม่');
    else if(id==='rope')finish(good,'👟 กระโดดข้ามได้!','โดนยาง! ลองรอแถบเขียว');
    else finish(aim===target&&good,'🔮 เข้าเป้าพอดี!','พลาดเป้า! เช็กเลนและแรงอีกครั้ง');
  }
  function tick(now) {
    if (!screen.isConnected || (dialog && !dialog.open)) return;
    if (!started) return;
    const p=phase(now);
    if(p.limit&&p.elapsed>=p.limit) {
      finish(false,'','หมดจังหวะ ลองรอบต่อไป!');
    }
    draw(now);
    if(started)frameId=requestAnimationFrame(tick);
  }
  replay.addEventListener('click',reset);
  controls.forEach(x=>{x.disabled=true;});
  writeScore();cue.textContent='พร้อมแล้วกดเริ่ม';result.textContent='เล่นคนเดียว · แตะปุ่มหรือใช้ Tab แล้ว Enter';
  replay.textContent='เริ่มเล่น';
  return true;
}
