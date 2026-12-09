(() => {
  const sky = document.documentElement;
  const slider = document.getElementById('flight-path');
  if (!slider) return;

  const hud = slider.closest('.orbit-hud');
  const rail = document.getElementById('flight-rail');
  const theme = document.querySelector('.flight-theme');
  const themeButtons = [...(theme?.querySelectorAll('[data-sky-mode]') ?? [])];
  const knob = document.getElementById('flight-knob');
  const wake = document.getElementById('orbit-wake');
  const loop = document.querySelector('.orbit-guide');
  const meteors = document.querySelector('.sky-meteors');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const length = rail.getTotalLength();
  const points = Array.from({length: 321}, (_, i) => rail.getPointAtLength(length * i / 320));
  const samples = 320, turn = Math.PI * 2;
  const loopLength = loop.getTotalLength();
  const loopPoints = Array.from({length: samples}, (_, i) => loop.getPointAtLength(loopLength * i / samples));
  const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
  const ease = (value, from, to) => {
    const t = clamp((value - from) / (to - from));
    return t * t * (3 - 2 * t);
  };
  const atOrbit = angle => {
    const index = ((angle / turn % 1 + 1) % 1) * samples;
    const i = Math.floor(index), mix = index - i;
    const a = loopPoints[i], b = loopPoints[(i + 1) % samples];
    return {x: a.x + (b.x - a.x) * mix, y: a.y + (b.y - a.y) * mix};
  };
  const distance2 = (x, y) => (x.x - y.x) ** 2 + (x.y - y.y) ** 2;
  let current = 0, angle = 0, orbiting = false;
  // Distance travelled, not direction: both ways around the ribbon carry you outward.
  let journey = 0, lastOrbitAngle = 0, announcedStage = '', themeMode, themeTimer;
  const cosmicStages = ['Lua', 'Sistema Solar', 'Espaço galáctico', 'Via Láctea', 'Andrômeda', 'Quinteto de Stephan', 'Campo profundo', 'Além do campo profundo'];
  const stops = [.45, 1.45, 2.55, 3.8, 5.2, 6.5, 7.8];
  function updateJourney(inOrbit, countTravel) {
    if (!inOrbit) { journey = 0; lastOrbitAngle = 0; return; }
    if (countTravel) journey += Math.min(.65, Math.abs(angle - lastOrbitAngle)) / turn;
    lastOrbitAngle = angle;
  }
  let active = null, frame = 0, glideFrame = 0, pending, velocity = 0, lastSample = 0, traceTimer = 0;

  function traceActive(on) {
    clearTimeout(traceTimer);
    hud.dataset.tracing = String(on);
  }

  let meteor = null, meteorAngle = 0, meteorTravel = 0, meteorCount = 0, lastMeteor = -Infinity;

  function updateMeteors(inOrbit) {
    if (!inOrbit || reduced.matches) {
      meteor?.remove();
      meteor = null;
      if (!inOrbit) { meteorTravel = 0; meteorAngle = 0; }
      return;
    }
    meteorTravel += Math.abs(angle - meteorAngle);
    meteorAngle = angle;
    const now = performance.now();
    if (!meteors || meteor || now - lastMeteor < 8000 ||
        meteorTravel < (meteorCount ? turn * 2.15 : .18)) return;

    const streak = document.createElement('span');
    streak.className = 'sky-meteor';
    streak.dataset.alt = String(meteorCount % 2 === 1);
    streak.addEventListener('animationend', () => {
      streak.remove();
      if (meteor === streak) meteor = null;
    }, {once:true});
    meteor = streak;
    meteorTravel = 0;
    meteorCount++;
    lastMeteor = now;
    meteors.append(streak);
  }

  function draw(value, inOrbit = false, countTravel = true) {
    const q = current = clamp(value);
    orbiting = inOrbit;
    if (!inOrbit) angle = 0;
    updateJourney(inOrbit, countTravel);
    updateMeteors(inOrbit);
    const ready = q >= .9;
    const point = inOrbit ? atOrbit(angle) : points[Math.round(q * 320)];
    const stage = inOrbit ? cosmicStages[stops.filter(stop => journey >= stop).length] : q < .25 ? 'Nuvens' : q < .61 ? 'Entardecer' : q < .93 ? 'Noite' : 'Lua';
    hud.dataset.atStart = String(q === 0);
    hud.dataset.orbitReady = String(ready);
    hud.dataset.orbiting = String(inOrbit);

    knob.setAttribute('transform', 'translate(' + point.x + ' ' + point.y + ')');
    rail.setAttribute('stroke-dasharray', (length * q) + ' ' + length);
    slider.setAttribute('aria-valuenow', Math.round(q * 100));
    if (stage !== announcedStage) {
      slider.setAttribute('aria-valuetext', stage);
      announcedStage = stage;
    }
    if (inOrbit) {
      const direction = velocity < 0 ? -1 : 1;
      const trace = Array.from({length: 13}, (_, i) => atOrbit(angle - direction * .58 * (1 - i / 12)));
      wake.setAttribute('d', trace.map((p, i) => (i ? 'L' : 'M') + p.x + ' ' + p.y).join(' '));
    }
    const nightTheme = q >= .405;
    sky.classList.toggle('sky-night', nightTheme);
    const nextMode = nightTheme ? 'dark' : 'light';
    if (theme && themeMode !== nextMode) {
      theme.dataset.mode = themeMode = nextMode;
      for (const control of themeButtons) {
        control.setAttribute('aria-pressed', String(control.dataset.skyMode === nextMode));
      }
    }
    const dusk = ease(q, .05, .53), night = ease(q, .25, .76);
    const above = ease(q, .14, .9), moon = ease(q, .59, 1);
    const skyAngle = reduced.matches ? 0 : angle;
    const drift = reduced.matches ? 0 : journey;
    // Blend around shared waypoints so the next depth plane is already visible
    // as the nearer scene leaves. Each plane drifts through at a different speed.
    const cross = edge => ease(journey, Math.max(0, edge - .51), edge + .48);
    const [solar, galaxy, milky, andromeda, quintet, deep, beyond] = stops.map(cross);
    const layerY = (center, speed) => (reduced.matches ? 0 :
      clamp((journey - center) * speed, -155, 155)) + 'px';
    const layers = {
      '--orbit-visibility': .21 + .79 * ease(q, .86, 1),
      '--cloud-shift': (q * 48) + 'vh',
      '--cloud-opacity': 1 - above,
      '--cloud-light': 1 - .58 * night,
      '--cloud-sat': 1 - .31 * night,
      '--cloud-hue': (21 * dusk) + 'deg',
      '--dusk-opacity': dusk,
      '--space-opacity': night,
      '--stars-opacity': ease(q, .44, .93),
      '--stars-x': (q * 16 + Math.sin(skyAngle) * 10) + 'px',
      // The star texture tiles every 480px: wrapping the offset does not move the seam.
      '--stars-y': ((q * 22 + (drift * 82 - skyAngle * 1.8)) % 480) + 'px',
      '--stars-near-y': ((q * 34 + (drift * 146 - skyAngle * 3.1)) % 630) + 'px',
      '--moon-opacity': moon * (1 - solar),
      '--cosmos-solar': solar * (1 - galaxy),
      '--sun-glow': solar * (1 - galaxy) * .38,
      '--sun-x': (reduced.matches ? 72 : 55 + point.x * .055) + '%',
      '--cosmos-galaxy': galaxy * (1 - milky),
      '--cosmos-milky': milky * (1 - andromeda),
      '--cosmos-andromeda': andromeda * (1 - quintet),
      '--cosmos-quintet': quintet * (1 - deep),
      '--cosmos-deep': deep * (1 - beyond),
      '--cosmos-beyond': beyond,
      '--solar-y': layerY(.92, 128),
      '--galaxy-y': layerY(2.05, 87),
      '--milky-y': layerY(3.15, 66),
      '--andromeda-y': layerY(4.45, 54),
      '--quintet-y': layerY(5.85, 47),
      '--deep-y': layerY(7.15, 38),
      '--earth-drift': layerY(.86, 24),
      '--jupiter-drift': layerY(.98, 48),
      '--saturn-drift': layerY(1.1, 37),
      '--cosmos-flow': ((drift * 110) % 660) + 'px',
      '--cosmos-breathe': reduced.matches ? .6 : .59 + Math.sin(drift * .9) * .17,
      '--moon-shift': ((1 - moon) * 125 + (1 - Math.cos(skyAngle)) * 3 + ease(drift, 0, .9) * 94) + 'px',
      '--moon-orbit-x': (Math.sin(skyAngle) * 10) + 'px'
    };
    for (const [key, val] of Object.entries(layers)) {
      sky.style.setProperty(key, val);
    }
  }

  function seek(e, pointerStart = false) {
    const matrix = slider.getScreenCTM();
    if (!matrix) return;
    const pos = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
    let best = 0, nearest = Infinity;
    const byJunction = orbiting && distance2(atOrbit(angle), loopPoints[0]) < 27 ** 2;
    if (!orbiting || byJunction || pointerStart && e.target.id === 'flight-hit') {
      for (let i = 0; i < points.length; i++) {
        const d = distance2(pos, points[i]);
        if (d < nearest) { nearest = d; best = i; }
      }
    }
    const q = best / 320;
    // Leaving the loop requires a NEW gesture on the lower trail. A slip
    // mid-drag never drops the sky back to the Moon.
    if (orbiting && pointerStart) {
      if (e.target.id === 'flight-hit' && q < .72 && nearest < 23 ** 2) draw(q);
      return;
    }
    if (orbiting || current >= .89) {
      const index = Math.round(angle * samples / turn);
      const span = orbiting ? 45 : 35;
      let step = 0, distance = Infinity, score = Infinity;
      // Project on nearby segments rather than snapping to one sampled dot.
      // At the crossover this excludes the other branch a half turn away.
      for (let j = index - span; j <= index + span; j++) {
        const i = ((j % samples) + samples) % samples;
        const a = loopPoints[i], b = loopPoints[(i + 1) % samples];
        const dx = b.x - a.x, dy = b.y - a.y;
        const mix = clamp(((pos.x - a.x) * dx + (pos.y - a.y) * dy) / (dx * dx + dy * dy || 1));
        const d = distance2(pos, {x: a.x + dx * mix, y: a.y + dy * mix});
        const delta = (j + mix) * turn / samples - angle;
        const cost = d + (delta * 9) ** 2;
        if (cost < score) { score = cost; step = delta; distance = d; }
      }
      // Exit a continuous drag only when the pointer intentionally takes the
      // lower side of the dotted bridge, not when it crosses the infinity knot.
      if (byJunction && q > .76 && q < .951 && nearest < 13 ** 2 && nearest + 72 < distance) {
        velocity = 0;
        lastSample = e.timeStamp;
        draw(q);
        return;
      }
      const join = !orbiting && distance <= 23 ** 2 &&
        (distance + 26 < nearest || pointerStart && e.target.id === 'orbit-hit' && distance + 6 < nearest);
      if (join || orbiting && distance <= 49 ** 2) {
        const delta = Math.abs(step) > .006 ? step : 0;
        const dt = Math.max(12, e.timeStamp - lastSample);
        velocity = delta ? clamp(delta / dt, -.004, .004) : 0;
        angle += delta;
        lastSample = e.timeStamp;
        draw(1, true, !pointerStart);
        return;
      }
      if (orbiting) { velocity = 0; lastSample = e.timeStamp; return; }
    }
    velocity = 0;
    lastSample = e.timeStamp;
    draw(q);
  }

  function discardFrames() {
    if (frame) cancelAnimationFrame(frame);
    if (glideFrame) cancelAnimationFrame(glideFrame);
    frame = glideFrame = 0;
  }

  function glide(timestamp) {
    if (!orbiting || reduced.matches || Math.abs(velocity) < .00035 || timestamp - lastSample > 95) { traceActive(false); return; }
    const start = angle, extra = velocity * 54, duration = 210;
    const t0 = performance.now();
    function coast(now) {
      if (reduced.matches) { glideFrame = 0; traceActive(false); return; }
      const t = clamp((now - t0) / duration);
      angle = start + extra * (1 - (1 - t) ** 3);
      draw(1, true);
      glideFrame = t === 1 ? 0 : requestAnimationFrame(coast);
      if (t === 1) traceActive(false);
    }
    glideFrame = requestAnimationFrame(coast);
  }

  slider.addEventListener('pointerdown', e => {
    if (active !== null || e.button !== 0) return;
    discardFrames();
    velocity = 0;
    lastSample = e.timeStamp;
    active = e.pointerId;
    traceActive(true);
    slider.focus({preventScroll: true});
    slider.setPointerCapture(active);
    seek(e, true);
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
      traceActive(false);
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
    } else if (prev && orbiting) {
      velocity = -.001;
      angle -= Math.PI / 6;
      draw(1, true);
    } else {
      velocity = 0;
      const keys = {PageUp: current + .2, PageDown: current - .2, Home: 0, End: 1};
      draw(next ? current + .04 : prev ? current - .04 : keys[e.key]);
    }
    traceActive(orbiting);
    if (orbiting) traceTimer = setTimeout(() => traceActive(false), 220);
  });

  for (const control of themeButtons) {
    control.addEventListener('click', () => {
      discardFrames();
      if (active !== null && slider.hasPointerCapture(active)) slider.releasePointerCapture(active);
      active = null;
      velocity = 0;
      traceActive(false);
      clearTimeout(themeTimer);
      if (!reduced.matches) {
        sky.classList.add('sky-mode-changing');
        themeTimer = setTimeout(() => sky.classList.remove('sky-mode-changing'), 550);
      }
      if (control.dataset.skyMode === 'dark') {
        angle = turn * .155;
        journey = 2.04;
        draw(1, true, false);
      } else {
        draw(0);
      }
    });
  }

  reduced.addEventListener('change', () => {
    discardFrames();
    traceActive(false);
    draw(current, orbiting);
  });
  draw(0);
})();
