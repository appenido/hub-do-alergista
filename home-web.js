/* Painel da Home. Os atalhos continuam pertencendo aos módulos originais. */
(() => {
  'use strict';
  const media = matchMedia('(min-width: 768px)');
  const wide = matchMedia('(min-width: 1260px)');
  const groups = {
    all: ['Acesso rápido', 'grid'],
    starred: ['Módulos favoritos', 'star'],
    recent: ['Recentes', 'clock'],
    clinic: ['Prática clínica', 'pulse'],
    therapy: ['Terapêutica especializada', 'capsule'],
    science: ['Conhecimento científico', 'book'],
    tools: ['Utilidades', 'tools']
  };
  const modules = {
    scores: ['clinic', 'Calcule escores clínicos e acesse os questionários.'],
    artigos: ['science', 'Consulte publicações científicas por tema.'],
    guidelines: ['science', 'Encontre diretrizes e consensos das sociedades médicas.'],
    eaaci: ['clinic', 'Consulte protocolos de bolso por condição clínica.'],
    educacao: ['science', 'Explore cursos, congressos e eventos científicos.'],
    imuno: ['therapy', 'Consulte anticorpos monoclonais e inibidores de JAK e BTK.'],
    interacao: ['clinic', 'Verifique possíveis interações entre medicamentos.'],
    imunoglobulinas: ['therapy', 'Consulte apresentações e calcule doses de imunoglobulina.'],
    medicamentos: ['clinic', 'Pesquise medicamentos, apresentações e doses.'],
    imunizacoes: ['therapy', 'Consulte vacinas, indicações e calendários de imunização.'],
    laboratorio: ['clinic', 'Pesquise exames e fichas de alérgenos.'],
    fisiopatologia: ['science', 'Explore vias imunológicas e mecanismos de doença.'],
    formulasInfantis: ['therapy', 'Compare fórmulas infantis por composição e fabricante.'],
    crm: ['tools', 'Abra a busca de médicos do CFM em uma nova aba.'],
    instalar: ['tools', 'Veja como instalar o Hub no seu dispositivo.']
  };
  const paths = {
    grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    star:'m12 2 3.07 6.3L22 9.32l-5 4.85 1.18 6.86L12 17.8l-6.18 3.23L7 14.17 2 9.32 8.93 8.3Z',
    clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3.5 2',
    pulse:'M2 12h5l3-9 4 18 3-9h5',
    capsule:'M4 12 12 4a5.66 5.66 0 1 1 8 8l-8 8a5.66 5.66 0 0 1-8-8Zm4-4 8 8',
    book:'M12 6C9 4 6 4 2 5v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1Zm0 0v14',
    tools:'M3 3h7v7H3zM14 4h7m-3.5-3v7M3 17a4 4 0 1 0 8 0 4 4 0 1 0-8 0m11-3h7v7h-7z',
    saved:'M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z',
    menu:'M3 5h18v14H3zM9 5v14',
    search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5',
    moon:'M21 13A9.5 9.5 0 0 1 11 3a9 9 0 1 0 10 10Z',
    sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
    adjust:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm6 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
    left:'m15 6-6 6 6 6', right:'m9 6 6 6-6 6', done:'m4 12 5 5L20 6',
    bell:'M5 10a7 7 0 0 1 14 0c0 5 2 5 2 7H3c0-2 2-2 2-7M10 20q2 2 4 0'
  };
  function element(tag, cls, text) {
    const el = document.createElement(tag);
    el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }
  function icon(key) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'hw-icon');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', paths[key]);
    svg.append(path);
    return svg;
  }
  function button(cls, title, glyph, handler, showText = true) {
    const el = element('button', cls);
    el.type = 'button';
    if (glyph) el.append(icon(glyph));
    if (showText) el.append(element('span', 'hw-label', title));
    else el.setAttribute('aria-label', title);
    el.title = title;
    el.addEventListener('click', handler);
    return el;
  }
  function readSettings() {
    try { return JSON.parse(localStorage.getItem('hub_home_web_v1')) || {}; }
    catch { return {}; }
  }

  function mount() {
    const home = document.getElementById('page-dashboard');
    const grid = home?.querySelector('.quick-grid');
    const bar = document.querySelector('.topbar');
    const input = document.getElementById('hubSearchQuery');
    if (!grid || !bar || !input) return;
    const original = Array.from(grid.childNodes);
    const restore = [];
    function setAttribute(el, attr, value) {
      const old = el.getAttribute(attr);
      restore.push(() => old == null ? el.removeAttribute(attr) : el.setAttribute(attr, old));
      el.setAttribute(attr, value);
    }
    const cards = Array.from(grid.querySelectorAll(':scope > .qcard'));
    const saved = cards.find(card => card.dataset.nav === 'favoritos');
    const items = new Map();
    for (const card of cards) {
      if (card === saved) continue;
      const id = card.dataset.nav || (card.id === 'hubInstallBtn' ? 'instalar' : 'crm');
      const title = card.querySelector('.ql');
      const label = title?.firstElementChild || title;
      const names = {imuno:'Terapias-alvo', formulasInfantis:'Fórmulas infantis'};
      if (names[id] && label && /^pt/i.test(document.documentElement.lang)) {
        const originalName = label.textContent;
        label.textContent = names[id];
        restore.push(() => { if (label.textContent === names[id]) label.textContent = originalName; });
        setAttribute(card, 'aria-label', names[id]);
      }
      const name = label?.textContent.trim() || id;
      items.set(id, {card, name, group: modules[id]?.[0] || 'tools'});
    }
    const defaults = [...new Set([...Object.keys(modules), ...items.keys()])].filter(id => items.has(id));
    const valid = ids => Array.isArray(ids) ? [...new Set(ids.filter(id => items.has(id)))] : [];
    const prefs = readSettings();
    let order = [...new Set([...valid(prefs.order), ...defaults])];
    let stars = valid(prefs.stars);
    let recent = valid(prefs.recent).slice(0, 5);
    let dark = prefs.dark === true;
    let collapsed = typeof prefs.collapsed === 'boolean' ? prefs.collapsed : null;
    let filter = 'all', editing = false, dragging = null, priorOrder;
    const abort = new AbortController();
    const listen = (el, type, fn, options = {}) => el.addEventListener(type, fn, {...options, signal: abort.signal});
    function persist() {
      try {
        localStorage.setItem('hub_home_web_v1', JSON.stringify({
          order: editing ? priorOrder : order, stars, recent, dark, collapsed
        }));
      } catch { status.textContent = 'As preferências valem apenas para esta sessão.'; }
    }
    function enableKeyboard(el) {
      if (!el || el.tabIndex >= 0) return;
      setAttribute(el, 'role', 'button');
      setAttribute(el, 'tabindex', '0');
      listen(el, 'keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          el.click();
        }
      });
    }
    const status = element('div', 'hw-status');
    status.setAttribute('role', 'status');
    const heading = grid.previousElementSibling;
    const title = heading.querySelector('h2');
    const originalTitle = title.textContent;
    const sidebar = element('nav', 'hw-sidebar');
    sidebar.setAttribute('aria-label', 'Navegação do painel');
    const menu = button('hw-toggle', 'Recolher menu', 'menu', () => {
      collapsed = !isCollapsed();
      updateMenu();
      persist();
    }, false);
    const isCollapsed = () => collapsed ?? !wide.matches;
    function updateMenu() {
      const compact = isCollapsed();
      document.body.classList.toggle('hw-compact', compact);
      menu.title = compact ? 'Expandir menu' : 'Recolher menu';
      menu.setAttribute('aria-label', menu.title);
      menu.setAttribute('aria-expanded', String(!compact));
    }
    listen(wide, 'change', updateMenu);
    const filters = new Map();
    const select = element('select', 'hw-select');
    select.setAttribute('aria-label', 'Filtrar módulos');
    sidebar.append(element('div', 'hw-section', 'Meu painel'));
    for (const [key, [label, glyph]] of Object.entries(groups)) {
      if (key === 'clinic') sidebar.append(element('div', 'hw-section', 'Categorias'));
      const btn = button('hw-nav', label, glyph, () => setFilter(key));
      btn.dataset.filter = key;
      filters.set(key, btn);
      sidebar.append(btn);
      select.append(new Option(key === 'all' ? 'Todos os módulos' : label, key));
    }
    select.onchange = () => setFilter(select.value);
    const openSaved = () => saved?.click();
    const savedButton = button('hw-nav', 'Conteúdos salvos', 'saved', openSaved);
    sidebar.append(element('div', 'hw-separator'), savedButton);
    const foot = element('div', 'hw-foot');
    foot.append(element('span', '', 'Hub do Alergista'), element('small', '', 'Suporte à decisão clínica'));
    sidebar.append(foot);
    home.prepend(sidebar);
    const controls = element('div', 'hw-controls');
    const customize = button('hw-action', 'Personalizar', 'adjust', () => edit(!editing));
    const reset = button('hw-action hw-reset', 'Restaurar ordem', null, () => {
      order = [...defaults];
      render();
      status.textContent = 'Ordem original restaurada.';
    });
    const cancel = button('hw-action hw-cancel', 'Cancelar', null, () => edit(false, true));
    const savedTablet = button('hw-action hw-saved', 'Conteúdos salvos', 'saved', openSaved, false);
    controls.append(select, savedTablet, reset, cancel, customize);
    heading.classList.add('hw-heading');
    heading.append(controls);
    const helper = element('p', 'hw-help', 'Arraste os cartões ou use as setas para mudar a ordem.');
    const empty = element('p', 'hw-empty');
    const history = element('section', 'hw-history');
    history.setAttribute('aria-label', 'Ferramentas usadas recentemente');
    grid.before(helper, status);
    grid.after(empty, history);

    enableKeyboard(document.getElementById('btnPerfil'));
    const subtitle = element('small', 'hw-subtitle', 'Plataforma de suporte à prática clínica');
    bar.querySelector('.tb-name').append(subtitle);
    const magnifier = icon('search');
    const shortcut = element('kbd', 'hw-key', /Mac/.test(navigator.platform) ? '⌘ K' : 'Ctrl + K');
    const placeholder = input.placeholder;
    const smaller = matchMedia('(max-width: 930px)');
    function searchHint() {
      input.placeholder = smaller.matches ? 'Buscar no Hub…' : 'Buscar medicamentos, protocolos, scores…';
    }
    listen(smaller, 'change', searchHint);
    searchHint();
    input.before(magnifier);
    input.after(shortcut);
    const bell = document.getElementById('btnNotif');
    const bellIcon = icon('bell');
    bell.prepend(bellIcon);
    const theme = button('hw-theme', 'Modo escuro', null, () => {
      dark = !dark;
      applyTheme();
      persist();
    }, false);
    function applyTheme() {
      document.body.classList.toggle('hw-night', dark);
      theme.replaceChildren(icon(dark ? 'sun' : 'moon'));
      theme.title = dark ? 'Ativar modo claro' : 'Ativar modo escuro';
      theme.setAttribute('aria-label', theme.title);
    }
    bar.prepend(menu);
    bell.before(theme);
    applyTheme();
    updateMenu();
    // Reutiliza o formulário e o mecanismo de busca do Hub, inclusive nas telas internas.
    const pages = window._BUSCA_PAGINAS || [];
    const entries = [
      ['eaaci','protocolos de bolso anafilaxia'],
      ['medicamentos','medicamentos fármacos doses posologia'],
      ['laboratorio','laboratório exames ige'],
      ['imunizacoes','imunizações vacinas calendário vacinação'],
      ['formulasInfantis','fórmulas infantis aplv'],
      ['fisiopatologia','fisiopatologia mecanismos imunológicos']
    ].filter(([key]) => !pages.some(([id]) => key === id));
    pages.push(...entries);
    const alignSearch = () => {
      const rect = input.form.getBoundingClientRect();
      document.body.style.setProperty('--hw-search-x', rect.left + 'px');
      document.body.style.setProperty('--hw-search-y', rect.bottom + 6 + 'px');
      document.body.style.setProperty('--hw-search-width', Math.max(340,rect.width) + 'px');
    };
    const resize = new ResizeObserver(alignSearch);
    resize.observe(input.form);
    listen(window, 'resize', alignSearch);
    listen(input, 'focus', alignSearch);
    listen(document, 'keydown', event => {
      if (event.key === 'Escape' && editing) { edit(false, true); customize.focus(); }
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'k') {
        if (document.querySelector('dialog[open],[aria-modal="true"]:not([hidden]).open')) return;
        event.preventDefault();
        input.focus({preventScroll: true});
        input.select();
      }
    });

    function edit(on, discard = false) {
      if (on) { priorOrder = [...order]; filter = 'all'; }
      else if (discard) order = priorOrder;
      editing = on;
      home.classList.toggle('hw-editing', editing);
      customize.replaceChildren(icon(on ? 'done' : 'adjust'), element('span','hw-label', on ? 'Concluir' : 'Personalizar'));
      customize.title = on ? 'Concluir' : 'Personalizar';
      if (!on && !discard) persist();
      render();
    }
    function setFilter(key) {
      if (editing) edit(false, true);
      filter = key;
      render();
      window.scrollTo(0,0);
      home.parentElement.scrollTop = 0;
    }
    function move(id, target, focus) {
      if (!editing || !items.has(id) || id === target || !items.has(target)) return;
      const from = order.indexOf(id), to = order.indexOf(target);
      order.splice(from, 1);
      order.splice(to, 0, id);
      render();
      const item = items.get(id);
      if (focus) (focus.disabled ? (focus === item.left ? item.right : item.left) : focus).focus();
      status.textContent = item.name + ' na posição ' + (visible().indexOf(id) + 1) + '.';
    }
    function visible() {
      return (filter === 'recent' ? recent : order).filter(id => {
        const {card, group} = items.get(id);
        return !card.hidden && (filter === 'all' || filter === 'recent' ||
          (filter === 'starred' ? stars.includes(id) : group === filter));
      });
    }
    function remember(id) {
      if (!items.has(id)) return;
      recent = [id, ...recent.filter(other => other !== id)].slice(0, 5);
      persist();
      renderHistory();
    }
    function renderHistory() {
      const available = recent.filter(id => !items.get(id).card.hidden);
      history.hidden = !available.length || filter !== 'all' || editing;
      history.replaceChildren();
      if (history.hidden) return;
      const label = element('h3', '', 'Usados recentemente');
      label.prepend(icon('clock'));
      history.append(label);
      for (const id of available) {
        const item = items.get(id);
        history.append(button('hw-chip', item.name, null, () => item.card.click()));
      }
      history.append(button('hw-clear', 'Limpar', null, () => {
        recent = [];
        persist();
        renderHistory();
      }));
    }
    function render() {
      const shown = visible();
      title.textContent = groups[filter][0];
      select.value = filter;
      for (const [key, btn] of filters) btn.setAttribute('aria-pressed', String(key === filter));
      helper.hidden = reset.hidden = cancel.hidden = !editing;
      empty.hidden = !!shown.length;
      if (!shown.length) empty.textContent = filter === 'starred'
        ? 'Clique na estrela de um módulo para adicioná-lo aos favoritos.'
        : 'Os módulos que você abrir aparecerão aqui.';
      const sequence = filter === 'recent' ? [...shown, ...order.filter(id => !shown.includes(id))] : order;
      for (const id of sequence) {
        const {tile, card, star, left, right} = items.get(id);
        const index = shown.indexOf(id);
        tile.hidden = index < 0;
        tile.draggable = editing;
        card.inert = editing;
        star.setAttribute('aria-pressed', String(stars.includes(id)));
        left.disabled = index <= 0;
        right.disabled = index === shown.length - 1;
        grid.append(tile);
      }
      renderHistory();
    }

    for (const [id, item] of items) {
      const {card, name} = item;
      const tile = element('div', 'hw-tile');
      tile.dataset.module = id;
      const star = button('hw-star', 'Favoritar ' + name, 'star', () => {
        const selected = !stars.includes(id);
        stars = selected ? [...stars, id] : stars.filter(key => key !== id);
        star.setAttribute('aria-pressed', String(selected));
        persist();
        if (filter === 'starred') { render(); filters.get('starred').focus(); }
      }, false);
      const left = button('hw-move hw-left', 'Mover ' + name + ' para antes', 'left', () => move(id, visible()[visible().indexOf(id)-1], left), false);
      const right = button('hw-move hw-right', 'Mover ' + name + ' para depois', 'right', () => move(id, visible()[visible().indexOf(id)+1], right), false);
      const tip = element('span', 'hw-tip', modules[id]?.[1] || name);
      tip.id = 'hw-tip-' + id;
      tip.setAttribute('role', 'tooltip');
      enableKeyboard(card);
      setAttribute(card, 'aria-describedby', tip.id);
      tile.append(card, star, left, right, tip);
      Object.assign(item, {tile, star, left, right});
      listen(card, 'click', () => { if (!card.dataset.nav) remember(id); });
      tile.ondragstart = event => {
        if (!editing || event.target !== tile) return event.preventDefault();
        dragging = id;
        event.dataTransfer.setData('text/plain', id);
        event.dataTransfer.effectAllowed = 'move';
        tile.classList.add('hw-drag');
      };
      tile.ondragover = event => {
        if (!dragging || dragging === id) return;
        event.preventDefault();
        tile.classList.add('hw-over');
      };
      tile.ondragleave = event => { if (!tile.contains(event.relatedTarget)) tile.classList.remove('hw-over'); };
      tile.ondrop = event => {
        if (!dragging) return;
        event.preventDefault();
        move(dragging, id);
        stopDrag();
      };
      tile.ondragend = stopDrag;
    }
    function stopDrag() {
      dragging = null;
      for (const {tile} of items.values()) tile.classList.remove('hw-drag','hw-over');
    }
    if (saved) saved.hidden = true;
    // Observa também os acessos por pesquisa e histórico do navegador.
    const activePage = () => document.querySelector('.scroll-area > .page.active')?.id.slice(5);
    let current = activePage();
    const active = new MutationObserver(() => {
      const id = activePage();
      if (!id || id === current) return;
      current = id;
      if (id === 'dashboard') render();
      else remember(id);
    });
    for (const page of document.querySelectorAll('.scroll-area > .page')) {
      active.observe(page, {attributes:true, attributeFilter:['class']});
    }
    const installation = new MutationObserver(render);
    if (items.has('instalar')) installation.observe(items.get('instalar').card, {attributes:true, attributeFilter:['hidden']});
    document.body.classList.add('hw-web');
    render();

    // Restaura exatamente os mesmos nós e eventos ao voltar à largura de celular.
    return () => {
      abort.abort();
      active.disconnect();
      installation.disconnect();
      resize.disconnect();
      for (const row of entries) {
        const position = pages.indexOf(row);
        if (position !== -1) pages.splice(position, 1);
      }
      for (const {card} of items.values()) {
        card.inert = false;
      }
      for (const resetAttribute of restore) resetAttribute();
      if (saved) saved.hidden = false;
      grid.replaceChildren(...original);
      for (const el of [sidebar, controls, status, helper, history, empty, subtitle, menu, theme, shortcut, magnifier, bellIcon]) el.remove();
      title.textContent = originalTitle;
      heading.classList.remove('hw-heading');
      home.classList.remove('hw-editing');
      input.placeholder = placeholder;
      document.body.classList.remove('hw-web','hw-night','hw-compact');
      for (const prop of ['x','y','width']) document.body.style.removeProperty('--hw-search-' + prop);
    };
  }
  let cleanup;
  function sync() {
    if (media.matches && !cleanup) cleanup = mount();
    else if (!media.matches && cleanup) { cleanup(); cleanup = null; }
  }
  function start() { sync(); media.addEventListener('change', sync); }
  if (document.readyState === 'complete') start();
  else document.addEventListener('DOMContentLoaded', start, {once:true});
})();
