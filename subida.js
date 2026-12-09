(() => {
  const sky = document.documentElement;
  const slider = document.getElementById('flight-path');
  if (!slider) return;

  const hud = slider.closest('.orbit-hud');
  const rail = document.getElementById('flight-rail');
  const knob = document.getElementById('flight-knob');
  const destination = document.getElementById('flight-destination');
  const wake = document.getElementById('orbit-wake');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const length = rail.getTotalLength();
  const points = Array.from({length: 321}, (_, i) => rail.getPointAtLength(length * i / 320));
  const cx = 404, cy = 32, rx = 44, ry = 26;
  const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
  const ease = (value, from, to) => {
    const t = clamp((value - from) / (to - from));
    return t * t * (3 - 2 * t);
  };
  const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));
  const atOrbit = angle => ({x: cx + rx * Math.cos(angle), y: cy - ry * Math.sin(angle)});
  const distance2 = (x, y) => (x.x - y.x) ** 2 + (x.y - y.y) ** 2;
  let current = 0, angle = 0, orbiting = false;
  let active = null, frame = 0, glideFrame = 0, pending, velocity = 0, lastSample = 0;

  function draw(value, inOrbit = false) {
    const q = current = clamp(value);
    orbiting = inOrbit;
    if (!inOrbit) angle = 0;
    const ready = q >= .9;
    const point = inOrbit ? atOrbit(angle) : points[Math.round(q * 320)];
    const stage = inOrbit ? 'Em órbita da Lua' : q < .25 ? 'Nuvens' : q < .61 ? 'Entardecer' : q < .93 ? 'Noite' : 'Lua';
    hud.dataset.atStart = String(q === 0);
    hud.dataset.orbitReady = String(ready);
    hud.dataset.orbiting = String(inOrbit);

    knob.setAttribute('transform', 'translate(' + point.x + ' ' + point.y + ')');
    const shift = ease(q, .88, 1);
    destination.setAttribute('transform', 'translate(' + (448 - shift * 44) + ' 32)');
    rail.setAttribute('stroke-dasharray', (length * q) + ' ' + length);
    slider.setAttribute('aria-valuenow', Math.round(q * 100));
    slider.setAttribute('aria-valuetext', stage);
    if (inOrbit) {
      const behind = atOrbit(angle - (velocity < 0 ? -.56 : .56));
      wake.setAttribute('d', 'M' + behind.x + ' ' + behind.y + ' A44 26 0 0 ' + (velocity < 0 ? 1 : 0) + ' ' + point.x + ' ' + point.y);
    }
    sky.classList.toggle('sky-night', q >= .405);
    const dusk = ease(q, .05, .53), night = ease(q, .25, .76);
    const above = ease(q, .14, .9), moon = ease(q, .59, 1);
    const skyAngle = reduced.matches ? 0 : angle;
    const layers = {
      '--orbit-visibility': ease(q, .88, 1),
      '--cloud-shift': (q * 48) + 'vh',
      '--cloud-opacity': 1 - above,
      '--cloud-light': 1 - .58 * night,
      '--cloud-sat': 1 - .31 * night,
      '--cloud-hue': (21 * dusk) + 'deg',
      '--dusk-opacity': dusk,
      '--space-opacity': night,
      '--stars-opacity': ease(q, .44, .93),
      '--stars-x': ((q * 16 + skyAngle * 18) % 520) + 'px',
      '--stars-y': ((q * 32 - skyAngle * 6) % 480) + 'px',
      '--moon-opacity': moon,
      '--moon-shift': ((1 - moon) * 125 + (1 - Math.cos(skyAngle)) * 3) + 'px',
      '--moon-orbit-x': (Math.sin(skyAngle) * 10) + 'px'
    };
    for (const [key, val] of Object.entries(layers)) {
      sky.style.setProperty(key, val);
    }
  }

  function seek(e) {
    const matrix = slider.getScreenCTM();
    if (!matrix) return;
    const pos = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
    let best = 0, nearest = Infinity;
    for (let i = 0; i < points.length; i++) {
      const d = distance2(pos, points[i]);
      if (d < nearest) { nearest = d; best = i; }
    }
    const q = best / 320;
    const x = (pos.x - cx) / rx, y = (cy - pos.y) / ry;
    const radial = Math.hypot(x,y);
    const aim = Math.atan2(y,x);
    const ringDistance = distance2(pos, atOrbit(aim));
    const backOnTrail = q < .94 && (pos.y > 59 || pos.x < 352) && nearest < ringDistance * .72;
    const joinsOrbit = current >= .9 && radial > .37 && ringDistance <= 19 ** 2 &&
      (e.target.id === 'orbit-hit' || ringDistance < nearest || (current === 1 && q > .98));
    if ((orbiting && !backOnTrail) || joinsOrbit) {
      if (radial < .32) return;
      const delta = wrap(aim - angle);
      const dt = Math.max(10, e.timeStamp - lastSample);
      if (Math.abs(delta) > .002) velocity = clamp(delta / dt, -.004, .004);
      angle += delta;
      lastSample = e.timeStamp;
      draw(1, true);
    } else {
      velocity = 0;
      lastSample = e.timeStamp;
      draw(q);
    }
  }

  function discardFrames() {
    if (frame) cancelAnimationFrame(frame);
    if (glideFrame) cancelAnimationFrame(glideFrame);
    frame = glideFrame = 0;
  }

  function glide(timestamp) {
    if (!orbiting || reduced.matches || Math.abs(velocity) < .00035 || timestamp - lastSample > 95) return;
    const start = angle, extra = velocity * 60, duration = 160;
    const t0 = performance.now();
    function coast(now) {
      if (reduced.matches) { glideFrame = 0; return; }
      const t = clamp((now - t0) / duration);
      angle = start + extra * (1 - (1 - t) ** 3);
      draw(1, true);
      glideFrame = t === 1 ? 0 : requestAnimationFrame(coast);
    }
    glideFrame = requestAnimationFrame(coast);
  }

  slider.addEventListener('pointerdown', e => {
    if (active !== null || e.button !== 0) return;
    discardFrames();
    velocity = 0;
    lastSample = e.timeStamp;
    active = e.pointerId;
    slider.focus({preventScroll: true});
    slider.setPointerCapture(active);
    seek(e);
  });

  slider.addEventListener('pointermove', e => {
    if (active !== e.pointerId) return;
    pending = e;
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; seek(pending); });
  });
  slider.addEventListener('pointerup', e => {
    if (active !== e.pointerId) return;
    if (frame) { cancelAnimationFrame(frame); frame = 0; seek(pending); }
    active = null;
    glide(e.timeStamp);
  });
  for (const event of ['pointercancel', 'lostpointercapture']) {
    slider.addEventListener(event, e => {
      if (active !== e.pointerId) return;
      active = null;
      discardFrames();
    });
  }

  slider.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const next = ['ArrowUp', 'ArrowRight'].includes(e.key);
    const prev = ['ArrowDown', 'ArrowLeft'].includes(e.key);
    if (!next && !prev && !['PageUp','PageDown','Home','End'].includes(e.key)) return;
    e.preventDefault();
    discardFrames();
    if (next && current === 1) {
      velocity = .001;
      angle += Math.PI / 6;
      draw(1, true);
    } else if (prev && orbiting && wrap(angle) > .3) {
      velocity = -.001;
      angle -= Math.PI / 6;
      draw(1, true);
    } else {
      velocity = 0;
      const keys = {PageUp: current + .2, PageDown: current - .2, Home: 0, End: 1};
      draw(next ? current + .04 : prev ? current - .04 : keys[e.key]);
    }
  });

  reduced.addEventListener('change', () => {
    discardFrames();
    draw(current, orbiting);
  });
  draw(0);
})();
