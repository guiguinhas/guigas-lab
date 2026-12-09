(() => {
  const card = document.querySelector('#nomad');
  const artwork = card?.querySelector('.case-gallery-track');
  if (!artwork || !('IntersectionObserver' in window)) return;
  const inView = .46;
  const outOfView = .22;
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio >= inView) card.setAttribute('data-in-view', '');
    else if (entry.intersectionRatio <= outOfView) card.removeAttribute('data-in-view');
  }, { threshold: [outOfView, inView] });
  observer.observe(artwork);
})();
