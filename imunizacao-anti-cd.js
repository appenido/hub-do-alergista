/* Imunização anti-CD19/20: grade de medicamentos com ficha aberta logo abaixo da linha tocada. */
(() => {
  const section = document.getElementById('vac-anti-cd19-20');
  if (!section) return;
  const grid = section.querySelector('.cd-grid');
  const tiles = [...grid.querySelectorAll('.cd-tile')];
  let active = null;

  function place(tile, detail) {
    grid.appendChild(detail);
    const top = tile.offsetTop;
    const rowEnd = tiles.filter(t => t.offsetTop === top).pop() || tile;
    rowEnd.after(detail);
  }

  function close() {
    if (!active) return;
    active.tile.setAttribute('aria-expanded', 'false');
    active.detail.hidden = true;
    grid.appendChild(active.detail);
    active = null;
  }

  function open(tile) {
    const detail = document.getElementById(tile.getAttribute('aria-controls'));
    if (!detail) return;
    close();
    detail.hidden = false;
    place(tile, detail);
    tile.setAttribute('aria-expanded', 'true');
    active = {tile, detail};
    const rect = detail.getBoundingClientRect();
    if (rect.top < 70 || rect.top > window.innerHeight * 0.75) {
      const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      detail.scrollIntoView({block: 'start', behavior: smooth ? 'smooth' : 'auto'});
    }
  }

  grid.addEventListener('click', event => {
    const closer = event.target.closest('.cd-close');
    if (closer) {
      const tile = active && active.tile;
      close();
      if (tile) tile.focus({preventScroll: true});
      return;
    }
    const tile = event.target.closest('.cd-tile');
    if (!tile) return;
    if (active && active.tile === tile) close();
    else open(tile);
  });

  section.addEventListener('keydown', event => {
    if (event.key === 'Escape' && active) {
      const tile = active.tile;
      close();
      tile.focus({preventScroll: true});
    }
  });

  let lastWidth = grid.clientWidth;
  new ResizeObserver(() => {
    if (grid.clientWidth === lastWidth) return;
    lastWidth = grid.clientWidth;
    if (active) place(active.tile, active.detail);
  }).observe(grid);
})();
