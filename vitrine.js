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
    const caption = article.querySelector('.demo-caption');
    const expand = article.querySelector('.demo-expand');
    const productCaption = caption.textContent;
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
      caption.textContent = state.view === 'product' ? productCaption : 'Captura real · clique para ampliar';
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
