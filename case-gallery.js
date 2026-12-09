document.querySelectorAll('[data-case-gallery]').forEach((gallery) => {
  const track = gallery.querySelector('.case-gallery-track');
  const controls = gallery.querySelector('.case-stack-controls');
  const slider = gallery.querySelector('input[type=range]');
  const readout = gallery.querySelector('.case-stack-status');
  const cards = Array.from(track?.querySelectorAll('figure') || []);
  if (!controls || !slider || !readout || cards.length < 2) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let active = 0, wanted = 0, pending = null, gesture = null;
  const wrap = (i) => (i + cards.length) % cards.length;
  const paint = () => {
    cards.forEach((card,i) => {
      const slot = i === active ? '0' : i === wrap(active + 1) ? '1' : i === wrap(active - 1) ? '-1' : 'hidden';
      card.dataset.slot = slot;
      card.setAttribute('aria-hidden', String(slot !== '0'));
    });
    slider.value = String(active);
    const title = cards[active].querySelector('figcaption').textContent;
    slider.setAttribute('aria-valuetext', (active + 1) + ' de ' + cards.length + ': ' + title);
    readout.textContent = title + ' · ' + (active + 1) + '/' + cards.length;
  };
  const clear = () => {
    if (pending !== null) {clearTimeout(pending); pending = null;}
    cards.forEach(c => c.classList.remove('stack-out-left','stack-out-right'));
  };
  const jump = (to,dir,animate) => {
    clear();
    wanted = wrap(to);
    if (active === wanted) {paint(); return;}
    if (!animate || reduce.matches) {active=wanted;paint();return;}
    cards[active].classList.add(dir > 0 ? 'stack-out-left' : 'stack-out-right');
    pending=setTimeout(() => {clear();active=wanted;paint();},180);
  };
  const move = dir => jump(wanted + dir,dir,true);
  controls.querySelector('[data-case-prev]').addEventListener('click',()=>move(-1));
  controls.querySelector('[data-case-next]').addEventListener('click',()=>move(1));
  slider.addEventListener('input',()=>jump(Number(slider.value),0,false));
  track.addEventListener('keydown',(event)=>{
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();move(event.key === 'ArrowRight' ? 1 : -1);
    }
  });
  track.addEventListener('pointerdown',(event)=>{
    if (event.isPrimary === false || event.button !== 0) return;
    gesture={id:event.pointerId,x:event.clientX,y:event.clientY};
    track.classList.add('is-grabbing');
    if (track.setPointerCapture) track.setPointerCapture(event.pointerId);
  });
  const finish=(event)=>{
    if (!gesture || event.pointerId !== gesture.id) return;
    const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;
    gesture=null;track.classList.remove('is-grabbing');
    if (event.type === 'pointerup' && Math.abs(dx)>=36 && Math.abs(dx)>Math.abs(dy)*1.2) move(dx<0 ? 1 : -1);
  };
  track.addEventListener('pointerup',finish);
  track.addEventListener('pointercancel',finish);
  track.addEventListener('lostpointercapture',finish);
  gallery.dataset.stackReady='';
  controls.hidden=false;slider.hidden=false;readout.hidden=false;
  paint();
});
