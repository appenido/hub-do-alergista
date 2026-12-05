/* Os detalhes nativos mantêm cada orientação dentro do cartão selecionado. */
(() => {
  const section = document.getElementById('vac-anti-cd19-20');
  if (!section) return;
  const rail = section.querySelector('.cd-drugs');
  const controls = section.querySelector('.cd-scroll-tools');
  const [previous, next] = controls.querySelectorAll('button');

  function updateControls() {
    if (!section.open || !rail.clientWidth) return;
    const limit = rail.scrollWidth - rail.clientWidth;
    controls.hidden = limit <= 1;
    previous.disabled = rail.scrollLeft <= 1;
    next.disabled = rail.scrollLeft >= limit - 1;
  }

  controls.addEventListener('click', event => {
    const button = event.target.closest('[data-cd-scroll]');
    if (!button) return;
    const direction = Number(button.dataset.cdScroll);
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    rail.scrollBy({left: direction * rail.clientWidth * 0.85, behavior: reducedMotion ? 'instant' : 'smooth'});
  });

  section.addEventListener('toggle', event => {
    const card = event.target;
    if (card.matches('.cd-drug[open]')) {
      const offset = card.getBoundingClientRect().left - rail.getBoundingClientRect().left;
      rail.scrollLeft += offset - 1;
    }
    updateControls();
  }, true);
  rail.addEventListener('scroll', updateControls, {passive:true});
  new ResizeObserver(updateControls).observe(rail);
  updateControls();
})();
