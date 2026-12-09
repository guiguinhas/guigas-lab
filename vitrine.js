(() => {
  const dialog = document.getElementById('demo-lightbox');
  const dialogImage = document.getElementById('demo-lightbox-image');
  const dialogTitle = document.getElementById('demo-lightbox-title');
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const cards = [];
  const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    for (const entry of entries) {
      const card = cards.find(state => state.stage === entry.target);
      card.visible = entry.isIntersecting;
      card.update();
    }
  }, { threshold: .1 }) : null;

  for (const article of document.querySelectorAll('[data-demo]')) {
    const title = article.querySelector('h3').textContent;
    const video = article.querySelector('video');
    const stage = article.querySelector('.demo-stage');
    const expand = article.querySelector('.demo-expand');
    const buttons = Array.from(article.querySelectorAll('[data-show]'));
    const views = Array.from(article.querySelectorAll('[data-view]'));
    const state = { stage, visible: !observer, view: 'product', update };

    function update() {
      const playing = state.view === 'product' && state.visible && !preference.matches && !document.hidden && !dialog.open;
      article.dataset.running = String(playing);
      if (video) {
        if (!playing) video.pause();
        else {
          if (!video.hasAttribute('src')) video.src = video.dataset.source;
          video.play().catch(() => {});
        }
      }
    }
    for (const button of buttons) button.addEventListener('click', () => {
      state.view = button.dataset.show;
      for (const control of buttons) control.setAttribute('aria-pressed', String(control === button));
      for (const panel of views) panel.hidden = panel.dataset.view !== state.view;
      update();
    });
    expand.addEventListener('click', () => {
      const image = expand.querySelector('img');
      dialogImage.src = image.currentSrc || image.src;
      dialogImage.alt = image.alt;
      dialogTitle.textContent = title;
      dialog.showModal();
      refresh();
    });
    cards.push(state);
    observer?.observe(stage);
    update();
  }
  function refresh() { for (const card of cards) card.update(); }
  dialog.addEventListener('close', refresh);
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  document.addEventListener('visibilitychange', refresh);
  preference.addEventListener('change', refresh);
})();

(() => {
  const timeline = document.querySelector('.firewatch-timeline');
  if (!timeline) return;
  const clock = timeline.querySelector('input');
  const radios = [...timeline.closest('fieldset').querySelectorAll('input[data-hour]')];
  const byHour = radios.slice(0, 4);
  if (!clock || byHour.length !== 4) return;
  const hours = ['Amanhecer', 'Dia', 'Pôr do sol', 'Noite'];

  function syncTimeline(radio) {
    const hour = Number(radio.dataset.hour);
    clock.value = String(hour);
    timeline.style.setProperty('--firewatch-progress', (hour * 100 / 3) + '%');
    const scene = radio.dataset.sceneName;
    clock.setAttribute('aria-valuetext', scene === hours[hour] ? scene : hours[hour] + ': ' + scene);
  }

  for (const radio of radios) radio.addEventListener('change', () => {
    if (radio.checked) syncTimeline(radio);
  });

  clock.addEventListener('input', () => {
    const radio = byHour[Number(clock.value)];
    radio.checked = true;
    syncTimeline(radio);
  });
  clock.addEventListener('click', () => {
    const radio = byHour[Number(clock.value)];
    if (!radio.checked) {
      radio.checked = true;
      syncTimeline(radio);
    }
  });
  syncTimeline(radios.find(radio => radio.checked) || byHour[1]);
  timeline.hidden = false;

  const hint = timeline.querySelector('.firewatch-hint');
  if (!hint || !('IntersectionObserver' in window)) return;
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (preference.matches) return;
  const explorer = timeline.closest('fieldset');
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= .75)) return;
    observer.disconnect();
    if (!preference.matches) timeline.classList.add('is-demonstrating');
  }, { threshold: .75 });
  function stopHint() {
    observer.disconnect();
    timeline.classList.remove('is-demonstrating');
  }
  hint.addEventListener('animationend', event => {
    if (event.animationName === 'firewatch-swipe') stopHint();
  });
  explorer.addEventListener('pointerdown', stopHint, { once: true, passive: true });
  explorer.addEventListener('keydown', stopHint, { once: true });
  preference.addEventListener('change', stopHint, { once: true });
  observer.observe(timeline);

})();
