/* UNIVERSE — interface: planet buttons, labels, reading window, About.
   The scene itself lives in universe.js; article texts live in articles.js. */
(() => {
  const essays = window.ESSAYS || [];
  const $ = id => document.getElementById(id);
  const page = $('universe'), canvas = $('space-canvas'), planetContainer = $('planet-container');
  const articleDialog = $('article-dialog'), aboutDialog = $('about-dialog');
  const introTitle = $('intro-title');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TRAVEL_MS = 950; // flight time before the reading window opens
  let activeIndex = 0, openTimer = 0;

  function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /* ---------- eight names: name > poetic concept > literary statement (texts live in fragments.js) ---------- */
  const signature = window.COPYRIGHT || {};
  $('copyright').textContent = `© ${signature.month} ${signature.year}`.toUpperCase();
  const worlds = (window.FRAGMENTS || []).map((f, i) => {
    const el = document.createElement('div');
    el.className = `world ${f.position}`; el.style.setProperty('--accent', f.accent);
    el.innerHTML = `<button type="button" class="world-button" aria-expanded="false" aria-controls="world-${i}"><span class="world-name">${escapeHTML(f.name)}</span></button><div class="world-reveal" id="world-${i}"><p class="world-phrase">${escapeHTML(f.concept)}</p><p class="world-statement">${escapeHTML(f.statement)}</p></div>`;
    $('worlds').appendChild(el);
    const [button, reveal] = el.children, w = { el, button, reveal, box: null, dodge: 0, middle: f.position.startsWith('middle'), bottom: f.position.startsWith('bottom'), center: f.position.endsWith('center') };
    // the whole block listens, so moving from the name onto its words keeps them there
    el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { tapped = null; near = w; showWorlds(); } });
    const leave = () => { if (near === w) { near = null; showWorlds(); } };
    el.addEventListener('pointerleave', leave);
    button.addEventListener('focus', () => { if (button.matches(':focus-visible')) { near = w; showWorlds(); } });
    button.addEventListener('blur', leave);
    return w;
  });
  // near: under the mouse or keyboard focus. tapped: chosen by touch. One name speaks at a time.
  let near = null, tapped = null, press = null;
  function showWorlds() {
    const H = page.clientHeight, small = innerWidth <= 760;
    worlds.forEach(w => {
      const open = w === (near || tapped), [phrase, statement] = w.reveal.children;
      w.open = open; w.el.classList.toggle('is-open', open); w.button.setAttribute('aria-expanded', open);
      const top = w.el.offsetTop, foot = top + w.el.offsetHeight + (open ? phrase.offsetHeight + statement.offsetHeight : 0);
      w.box = { x: w.el.offsetLeft + w.reveal.offsetLeft, w: w.reveal.offsetWidth, top, h: foot - top };
      // the lowest names rise to make room, clear of the signature (and, on phones, of their neighbours)
      const limit = small ? top - 10 : w.center ? $('copyright').offsetTop - 8 : H - 26;
      w.el.style.setProperty('--lift', `${w.bottom && open ? Math.max(0, Math.round(foot - limit)) : 0}px`);
    });
  }
  function selectWorld(w) { if (tapped !== w || (!w && near)) { tapped = w; near = null; showWorlds(); } }
  window.addEventListener('resize', showWorlds);
  // A press that travelled was a look around; one that lingered on open space was a bloom. Neither is a click.
  document.addEventListener('pointerdown', e => { press = { x: e.clientX, y: e.clientY, t: e.timeStamp, mouse: e.pointerType === 'mouse', moved: false }; }, true);
  document.addEventListener('pointermove', e => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6) press.moved = true; }, true);
  document.addEventListener('click', e => {
    const w = worlds.find(w => w.el.contains(e.target));
    if (e.detail && press && (press.moved || e.timeStamp - press.t > 350 || (w && press.mouse))) return; // a mouse only needs to hover
    selectWorld(w && w !== tapped ? w : null);
  });
  function dodgePlanets(planets, labels, H) { // MARS and JUPITER glide aside when a planet drifts through their words
    worlds.forEach(w => {
      if (!w.middle) return;
      let want = 0;
      if (w.open && w.box) {
        const b = w.box, clear = s => {
          const t = b.top + s - 8, f = b.top + b.h + s + 8, l = b.x - 8, r = b.x + b.w + 8;
          return !planets.some(p => p.x + p.r > l && p.x - p.r < r && p.y + p.r > t && p.y - p.r < f) && !labels.some(q => q.x + q.w > l && q.x < r && q.y + q.h > t && q.y < f);
        };
        let best = Infinity;
        for (let s = -H * .3; s <= H * .3; s += 6) {
          if (b.top + s < 110 || b.top + b.h + s > H - 80) continue;
          const cost = Math.abs(s) + Math.abs(s - w.dodge) * .6; if (cost < best && clear(s)) { best = cost; want = s; }
        }
        if (Math.abs(want) < 6) want = 0;
      }
      w.dodge += (want - w.dodge) * (reducedMotion ? 1 : .05);
      w.el.style.setProperty('--dodge', `${w.dodge.toFixed(1)}px`);
      w.el.style.translate = Math.abs(w.dodge) > .2 ? `0 ${w.dodge.toFixed(1)}px` : 'none';
    });
  }

  /* ---------- the person behind the sun (details live in creator.js) ---------- */
  const creator = window.CREATOR || {}, sunTrigger = $('sun-trigger'), card = $('creator-card');
  let sky = null, creatorOpen = false, creatorTimer = 0, cardBox = null;
  sunTrigger.setAttribute('aria-label', `The person behind this universe: ${creator.name || ''}`);
  card.setAttribute('aria-label', creator.name || '');
  const creatorLink = (label, href, title, extra = '') => `<a href="${escapeHTML(href)}" title="${escapeHTML(title)}"${extra}>${label} <span aria-hidden="true">↗</span></a>`;
  card.innerHTML = `<img class="creator-photo" alt="${escapeHTML(creator.name)}" hidden><div class="creator-text"><h2>${escapeHTML(creator.name)}</h2><p>${escapeHTML(creator.intro)}</p><div class="creator-links">${creator.email ? creatorLink('EMAIL', `mailto:${creator.email}`, creator.email) : ''}${creator.github ? creatorLink('GITHUB', creator.github, creator.github, ' target="_blank" rel="noopener"') : ''}</div></div><small>${escapeHTML(creator.signature)}</small>`;
  const photo = card.querySelector('img');
  photo.addEventListener('load', () => { photo.hidden = false; card.classList.add('has-photo'); if (creatorOpen) placeCreator(); });
  if (creator.photo) { photo.style.objectPosition = creator.photoFocus || '50% 35%'; photo.src = creator.photo; }

  function followSun(f, labels) { // the trigger is an invisible disc lying exactly on the 3D sun
    sky = { sun: f.sun, planets: f.planets, labels, W: f.W, H: f.H };
    const d = Math.max(f.sun.r * 2.15, 48);
    sunTrigger.style.width = sunTrigger.style.height = `${d.toFixed(1)}px`;
    sunTrigger.style.transform = `translate3d(${(f.sun.x - d / 2).toFixed(1)}px,${(f.sun.y - d / 2).toFixed(1)}px,0)`;
  }
  function placeCreator() { // the nearest free place beside the sun, clear of planets, titles and the eight names
    if (!sky) return;
    const { sun, W, H } = sky, w = card.offsetWidth, h = card.offsetHeight, edge = 12;
    const rect = el => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
    const avoid = [...sky.planets.map(p => ({ x: p.x - p.r, y: p.y - p.r, w: p.r * 2, h: p.r * 2, cost: 1.4 })), ...sky.labels.map(l => ({ ...l, cost: 1.8 })), ...worlds.map(o => ({ ...rect(o.el), cost: 40 })), { ...rect(textBox($('copyright'))), cost: 40 }];
    let best = Infinity, at = { x: edge, y: edge };
    for (let x = edge; x <= Math.max(edge, W - w - edge); x += 8) for (let y = edge; y <= Math.max(edge, H - h - edge); y += 8) {
      const gap = Math.hypot(sun.x - Math.min(Math.max(sun.x, x), x + w), sun.y - Math.min(Math.max(sun.y, y), y + h)) - sun.r;
      let cost = gap < 16 ? 400 + (16 - gap) * 40 : (gap - 16) * 1.1 + Math.max(0, gap - 70) * 2;
      cost += Math.abs(y + h / 2 - sun.y) * .10 + (x < sun.x ? 6 : 0);
      for (const o of avoid) {
        const ox = Math.min(x + w, o.x + o.w) - Math.max(x, o.x) + 8, oy = Math.min(y + h, o.y + o.h) - Math.max(y, o.y) + 8;
        if (ox > 0 && oy > 0) cost += o.cost * (220 + Math.min(ox, o.w) * Math.min(oy, o.h) * .12);
        if (cost >= best) break;
      }
      if (cost < best) { best = cost; at = { x, y }; }
    }
    cardBox = { ...at, w, h };
    card.style.left = `${at.x}px`; card.style.top = `${at.y}px`;
  }
  function textBox(el) { const r = document.createRange(); r.selectNodeContents(el); return r; }
  function showCreator(on) {
    clearTimeout(creatorTimer); creatorTimer = 0;
    if (on === creatorOpen) return;
    creatorOpen = on; if (on) placeCreator();
    card.classList.toggle('is-open', on); sunTrigger.setAttribute('aria-expanded', on); universe.setSun(on);
  }
  // Where is the pointer? 2: on the sun or the card. 1: crossing from one to the other. 0: elsewhere.
  function nearCreator(x, y) {
    const { sun } = sky, b = cardBox, inCard = x >= b.x - 4 && x <= b.x + b.w + 4 && y >= b.y - 4 && y <= b.y + b.h + 4;
    if (inCard || Math.hypot(x - sun.x, y - sun.y) <= sun.r * 1.12 + 2) return 2;
    const ex = Math.min(Math.max(x, b.x), b.x + b.w) - sun.x, ey = Math.min(Math.max(y, b.y), b.y + b.h) - sun.y;
    const k = Math.min(1, Math.max(0, ((x - sun.x) * ex + (y - sun.y) * ey) / (ex * ex + ey * ey || 1)));
    return Math.hypot(x - sun.x - ex * k, y - sun.y - ey * k) < sun.r ? 1 : 0;
  }
  const fadeCreator = ms => { if (!creatorTimer) creatorTimer = setTimeout(() => showCreator(false), ms); };
  sunTrigger.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !e.buttons) showCreator(true); });
  document.addEventListener('pointermove', e => {
    if (!creatorOpen || e.pointerType !== 'mouse') return;
    if (e.buttons && press && press.moved && !card.contains(e.target)) return showCreator(false); // looking around
    const where = nearCreator(e.clientX, e.clientY);
    if (where === 2) { clearTimeout(creatorTimer); creatorTimer = 0; } else fadeCreator(where ? 700 : 220);
  });
  document.documentElement.addEventListener('pointerleave', e => { if (creatorOpen && e.pointerType === 'mouse') fadeCreator(220); });
  document.addEventListener('click', e => { // touch: tap the sun to open, tap it again or anywhere else to close
    if (!press || press.mouse || press.moved || !e.detail || e.timeStamp - press.t > 350 || card.contains(e.target)) return;
    showCreator(e.target === sunTrigger && !creatorOpen);
  });
  sunTrigger.addEventListener('focus', () => { if (sunTrigger.matches(':focus-visible')) showCreator(true); });
  [sunTrigger, card].forEach(el => el.addEventListener('focusout', e => {
    if (creatorOpen && e.target.matches(':focus-visible') && e.relatedTarget !== sunTrigger && !card.contains(e.relatedTarget)) showCreator(false);
  }));
  window.addEventListener('resize', () => showCreator(false));

  /* ---------- scene ---------- */
  const universe = window.createUniverse({ canvas, count: essays.length, reducedMotion, onFrame: placeLabels, onIntroEnd: revealInterface });
  if (!universe.hasWebGL) page.classList.add('no-webgl');

  function revealInterface() { page.classList.remove('is-intro'); page.classList.add('is-ready'); }
  if (reducedMotion) revealInterface();
  $('skip-intro').addEventListener('click', () => universe.skipIntro());

  /* ---------- planets: one real button per article, pinned to its 3D planet ---------- */
  const markers = essays.map((essay, index) => {
    const planet = document.createElement('button');
    planet.type = 'button'; planet.className = 'planet'; planet.dataset.index = index;
    planet.style.setProperty('--planet-color', (universe.config.planets[index] || {}).css || '#fff');
    planet.setAttribute('aria-label', `Open article: ${essay.title}`);
    planet.innerHTML = `<span class="planet-info"><span class="planet-name">${escapeHTML(essay.title)}</span><span class="planet-type">${escapeHTML(essay.category || 'Planet')}</span></span>`;
    planet.addEventListener('click', e => travelTo(planetUnder(e, index)));
    planet.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') universe.setHover(index); });
    planet.addEventListener('pointerleave', () => universe.setHover(-1));
    planet.addEventListener('focus', () => { if (planet.matches(':focus-visible')) universe.setHover(index); });
    planet.addEventListener('blur', () => universe.setHover(-1));
    planetContainer.appendChild(planet);
    return { el: planet, info: planet.firstElementChild, left: false, shift: 0, w: 0, h: 0 };
  });
  // A nearby label may lie over another planet: the sphere under the pointer wins.
  let spheres = [];
  function planetUnder(e, fallback) {
    if (!e.detail) return fallback; // keyboard
    let best = fallback, depth = Infinity;
    spheres.forEach((p, i) => { if (Math.hypot(p.x - e.clientX, p.y - e.clientY) < p.r + 4 && p.depth < depth) { best = i; depth = p.depth; } });
    return best;
  }
  const measure = () => markers.forEach(m => { m.w = m.info.offsetWidth; m.h = m.info.offsetHeight; });
  measure(); window.addEventListener('resize', measure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);

  function placeLabels(f) {
    // opening title: arrives with the bloom, dissolves into the interface
    const inn = Math.min(1, Math.max(0, (f.introT - 5.0) / 1.1)), out = Math.min(1, Math.max(0, (f.introT - 7.5) / 1.0));
    introTitle.style.opacity = inn * (1 - out);
    introTitle.style.filter = out > 0 && out < 1 ? `blur(${out * 10}px)` : inn < 1 && inn > 0 ? `blur(${(1 - inn) * 8}px)` : 'none';

    spheres = f.planets;
    const boxes = [];
    f.planets.forEach((p, i) => {
      const m = markers[i], hit = Math.max(p.r * 2 + 18, 52), gap = p.r + 13;
      // labels point away from the sun, unless the window edge is in the way
      const fitsL = p.x - gap - m.w > 10, fitsR = p.x + gap + m.w < f.W - 10, off = p.x - f.sun.x, was = m.left;
      const host = p.host >= 0 ? f.planets[p.host] : null, side = host ? p.x - host.x : off; // a moon's label faces away from its planet
      if (Math.abs(side) > (host ? 10 : 24)) m.left = side < 0;
      if (m.left && !fitsL && fitsR) m.left = false; else if (!m.left && !fitsR && fitsL) m.left = true;
      if (m.left !== was) m.info.animate([{ opacity: 0 }, { opacity: 0, offset: .25 }, { opacity: 1 }], reducedMotion ? 1 : 900);
      m.el.style.width = m.el.style.height = `${hit}px`;
      m.el.style.transform = `translate3d(${(p.x - hit / 2).toFixed(2)}px,${(p.y - hit / 2).toFixed(2)}px,0)`;
      m.el.style.visibility = p.visible ? '' : 'hidden';
      m.el.style.zIndex = 1000 - Math.round(p.depth * 5);
      boxes.push({ i, x: m.left ? p.x - gap - m.w : p.x + gap, y: p.y - m.h / 2, base: p.y - m.h / 2, w: m.w, h: m.h, gap });
    });
    f.planets.forEach((p, i) => { // where a moon's label and its planet's would meet, the moon's rests above
      if (!(p.host >= 0)) return;
      const b = boxes[i], o = boxes[p.host];
      if (b.x < o.x + o.w + 8 && o.x < b.x + b.w + 8) b.y = Math.min(b.y, o.y - b.h - 6);
    });
    // labels that would collide ease apart vertically
    boxes.sort((a, b) => a.y - b.y);
    const target = boxes.map(b => b.y);
    boxes.forEach((b, k) => [...f.planets, f.sun].forEach((p, i) => { // keep a label off the sun and its neighbours' globes
      if (i === b.i || b.x > p.x + p.r || b.x + b.w < p.x - p.r) return;
      const mid = target[k] + b.h / 2, room = p.r + b.h / 2 + 3;
      if (Math.abs(mid - p.y) < room) target[k] = p.y + (mid < p.y ? -room : room) - b.h / 2;
    }));
    for (let k = 0; k < 3; k++) for (let a = 0; a < boxes.length; a++) for (let b = a + 1; b < boxes.length; b++) {
      const A = boxes[a], B = boxes[b];
      if (A.x < B.x + B.w + 8 && B.x < A.x + A.w + 8) { const o = target[a] + A.h + 6 - target[b]; if (o > 0) { target[a] -= o / 2; target[b] += o / 2; } }
    }
    boxes.forEach((b, k) => {
      const m = markers[b.i], want = target[k] - b.base;
      m.shift += (want - m.shift) * (reducedMotion ? 1 : .08);
      m.info.style.transform = `translate3d(${(m.left ? -b.gap - m.w : b.gap).toFixed(1)}px,${(m.shift - m.h / 2).toFixed(1)}px,0)`;
      m.info.style.textAlign = m.left ? 'right' : 'left';
    });
    const labels = boxes.map((b, k) => ({ x: b.x, y: target[k], w: b.w, h: b.h }));
    dodgePlanets(f.planets, labels, f.H);
    followSun(f, labels);
  }

  /* ---------- looking around: drag, scroll, press and hold ---------- */
  let drag = null, holdTimer = 0;
  const release = () => { drag = null; clearTimeout(holdTimer); universe.setHold(false); page.classList.remove('is-dragging'); };
  const look = e => { // starts on open space, or on one of the eight names
    if (e.button || !page.classList.contains('is-ready')) return;
    drag = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); page.classList.add('is-dragging');
    holdTimer = setTimeout(() => universe.setHold(true), 220);
  };
  const turn = e => {
    if (!drag) return;
    universe.drag(e.clientX - drag.x, e.clientY - drag.y); drag = { x: e.clientX, y: e.clientY };
  };
  [canvas, sunTrigger, ...worlds.map(w => w.el)].forEach(el => {
    el.addEventListener('pointerdown', look); el.addEventListener('pointermove', turn);
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => el.addEventListener(n, release));
  });
  window.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') universe.setPointer(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); });
  page.addEventListener('wheel', e => { if (!articleDialog.open && !aboutDialog.open) { e.preventDefault(); universe.zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .0012)); } }, { passive: false });

  /* ---------- reading window ---------- */
  function travelTo(index) {
    if (openTimer || articleDialog.open) return;
    showCreator(false); activeIndex = index; away = true; universe.setFocus(index); page.classList.add('is-travelling');
    openTimer = setTimeout(() => { openTimer = 0; openArticle(index); }, reducedMotion ? 0 : TRAVEL_MS);
  }
  /* Article content lives in articles.js; everything language-specific about the window itself is here. */
  const LANGUAGES = {
    zh: { tag: 'zh-CN', ending: '— 本片段完 —', see: '参见', comma: '，' },
    en: { tag: 'en', ending: '— END OF THIS FRAGMENT —', see: 'See ', comma: ', ' }
  };
  let language = 'zh'; // default; the reader's choice then carries from article to article
  const languageButtons = [...document.querySelectorAll('[data-language]')];

  function formatDate(iso) { // 2026-09-20 > 20 SEPTEMBER 2026, read as plain text so no time zone can shift it
    const [y, m, d] = String(iso || '').split('-');
    const month = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'][m - 1];
    return month ? `${d} ${month} ${y}` : '';
  }
  function renderArticle() {
    const essay = essays[activeIndex], text = essay.translations[language], ui = LANGUAGES[language];
    $('dialog-article').lang = ui.tag;
    $('dialog-label').textContent = text.label;
    $('dialog-title').textContent = text.title;
    $('dialog-date').textContent = formatDate(essay.publishedAt); $('dialog-date').dateTime = essay.publishedAt;
    $('dialog-intro').textContent = text.intro;
    $('dialog-body').innerHTML = renderBodySafe(text.body);
    $('dialog-ending').textContent = ui.ending;
    markView();
  }
  function openArticle(index) {
    const essay = essays[index]; if (!essay) return; activeIndex = index;
    $('dialog-number').textContent = `FRAGMENT / ${String(index + 1).padStart(2, '0')} — ${String(essays.length).padStart(2, '0')}`;
    renderArticle(); renderWork(); articlePlace = 0;
    articleDialog.style.setProperty('--accent', (universe.config.planets[index] || {}).css || '');
    if (!articleDialog.open) articleDialog.showModal();
    articleDialog.scrollTop = 0;
  }
  function switchLanguage(next) {
    if (next === language || !LANGUAGES[next]) return;
    // Both versions share the same blocks, so the reader returns to the same point of the same paragraph.
    const line = articleDialog.getBoundingClientRect().top + articleDialog.querySelector('.dialog-topbar').offsetHeight + 24;
    const blocks = () => [...$('dialog-body').children];
    const at = blocks().findIndex(b => b.getBoundingClientRect().bottom > line);
    const box = at >= 0 && blocks()[at].getBoundingClientRect(), through = box ? (line - box.top) / box.height : 0;
    const inBody = blocks()[0].getBoundingClientRect().top <= line, keep = articleDialog.scrollTop;
    language = next; renderArticle();
    if (!inBody) articleDialog.scrollTop = keep;
    else if (at < 0) articleDialog.scrollTop = articleDialog.scrollHeight;
    else { const b = blocks()[at].getBoundingClientRect(); articleDialog.scrollTop += b.top + b.height * through - line; }
    if (!reducedMotion) $('dialog-article').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: 'ease-out' });
  }
  languageButtons.forEach(b => b.addEventListener('click', () => { leaveWork(); switchLanguage(b.dataset.language); }));

  /* THE WORK: a third view beside the two languages, about the original work (essay.work in articles.js) */
  let workOpen = false, articlePlace = 0; // where the reader was in the article before looking at the work
  function markView() {
    languageButtons.forEach(b => b.setAttribute('aria-pressed', !workOpen && b.dataset.language === language));
    $('show-work').setAttribute('aria-pressed', workOpen);
    $('dialog-article').hidden = workOpen; $('dialog-work').hidden = !workOpen;
  }
  function renderWork() {
    const essay = essays[activeIndex], w = essay.work, section = $('dialog-work');
    if (!w) { section.innerHTML = '<p class="work-text">The work behind this article has not been added yet.</p>'; return; }
    const outside = (href, label, name) => `<a class="${name}" href="${escapeHTML(href)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
    section.innerHTML = `<p class="article-label">${escapeHTML(w.label || 'The work behind')} “${escapeHTML(essay.title)}”</p><h2>${escapeHTML(w.title)}</h2><p class="article-date">${escapeHTML([w.creator, w.year].filter(Boolean).join(' · '))}</p>
      <figure class="work-figure"><div class="work-plate" aria-hidden="true"><b>${escapeHTML(w.year)}</b></div><figcaption>${escapeHTML(w.imageCaption)}${w.imageCredit ? ` · ${outside(w.imageSource, escapeHTML(w.imageCredit), 'work-credit')}` : ''}</figcaption></figure>
      <p class="work-text">${escapeHTML(w.introduction)}</p>${w.wikipediaUrl ? outside(w.wikipediaUrl, 'READ ON WIKIPEDIA <span aria-hidden="true">↗</span>', 'work-link') : ''}`;
    if (!w.imageUrl) return; // the plate stays: a quiet stand-in instead of a broken image
    const figure = section.querySelector('.work-figure'), image = new Image();
    image.alt = w.imageAlt || ''; image.draggable = false;
    image.addEventListener('load', () => { figure.querySelector('.work-plate').replaceWith(image); figure.classList.add('has-image'); });
    image.src = w.imageUrl;
  }
  const fadeIn = el => { if (!reducedMotion) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: 'ease-out' }); };
  function leaveWork() {
    if (!workOpen) return;
    workOpen = false; markView(); articleDialog.scrollTop = articlePlace; fadeIn($('dialog-article'));
  }
  $('show-work').addEventListener('click', () => {
    if (workOpen) return;
    articlePlace = articleDialog.scrollTop; workOpen = true; markView(); articleDialog.scrollTop = 0; fadeIn($('dialog-work'));
  });

  const BLOCKS = { heading: t => `<h3>${t}</h3>`, note: t => `<p class="note">${t}</p>`, lead: t => `<p class="lead">${t}</p>`, paragraph: t => `<p>${t}</p>` };
  function renderBodySafe(body) {
    return (Array.isArray(body) ? body : []).map(b => (BLOCKS[b.type] || BLOCKS.paragraph)(typeset(b.text) + renderSource(b.source))).join('');
  }
  // Chinese fonts draw ’ full width, which splits words such as L’Inconnue: set those in the Latin face.
  const typeset = text => escapeHTML(text).replace(/[A-Za-z]+’[A-Za-z]+/g, '<span class="latin" lang="en">$&</span>').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  function renderSource(s) { // "See ..." marks a summary of the work, not a quotation from it
    if (!s) return '';
    const ui = LANGUAGES[language], gap = language === 'en' ? ' ' : '';
    return `<span class="source">${ui.see}${escapeHTML(s.author)}${ui.comma}<cite>${escapeHTML(s.work)}</cite>${gap}${escapeHTML(s.detail)}</span>`;
  }
  let away = false; // true while the camera is with a planet
  function returnToSystem() { if (!away) return; away = false; page.classList.remove('is-travelling'); universe.setFocus(-1); }
  articleDialog.addEventListener('close', returnToSystem);

  $('close-article').addEventListener('click', () => { articleDialog.close(); returnToSystem(); });
  $('next-article').addEventListener('click', () => {
    if (!essays.length) return;
    const next = (activeIndex + 1) % essays.length;
    universe.setFocus(next); openArticle(next);
  });
  // No visible link leads to About any more: add #about to the page address to open it.
  const checkAbout = () => { if (location.hash === '#about' && !aboutDialog.open && !articleDialog.open) aboutDialog.showModal(); };
  window.addEventListener('hashchange', checkAbout);
  $('close-about').addEventListener('click', () => aboutDialog.close());
  [articleDialog, aboutDialog].forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));
  document.querySelectorAll('a[href="#"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); const d = a.closest('dialog'); if (d) d.close(); }));
  document.addEventListener('keydown', e => { // dialogs close themselves on Escape
    if (e.key !== 'Escape') return;
    if (page.classList.contains('is-intro')) universe.skipIntro();
    else if (!articleDialog.open && !aboutDialog.open) { selectWorld(null); showCreator(false); }
  });

  showWorlds(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(showWorlds);
  checkAbout();
  window.UNIVERSE = universe;
  universe.start();
})();
