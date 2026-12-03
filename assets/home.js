/* ✦ itworksonmylab: imagined by a human, built by AI. */
/* Homepage pop-up book. Each chapter is an <article class="bk" data-yt data-title data-poster>. Its "Turn the page to watch"
   link goes to YouTube when this script doesn't run. With it, the book lifts off the shelf, three pages turn (with a
   page-turn sound if Sound is on), and the open book morphs into the video, which plays here.
   Closing is instant: the Close chapter button, Esc, or a click outside. Reduced motion skips straight to the video. */
(function () {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const KEY = 'iwoml-sound'; // remembers the Sound switch in this browser only; nothing is sent anywhere
  let sound = true;
  try { sound = localStorage.getItem(KEY) !== 'off'; } catch (e) { /* storage blocked: sound stays on */ }
  const sfx = new Audio('/assets/sfx/page-turn.mp3'); sfx.preload = 'none'; sfx.volume = .5;

  const books = [...document.querySelectorAll('.bk')];
  if (!books.length || typeof HTMLDialogElement !== 'function') return; // old browser: the links still go to YouTube

  // Sound switch
  document.querySelectorAll('.snd').forEach(b => {
    b.hidden = false; b.setAttribute('aria-pressed', sound);
    b.addEventListener('click', () => {
      sound = !sound; document.querySelectorAll('.snd').forEach(x => x.setAttribute('aria-pressed', sound));
      try { localStorage.setItem(KEY, sound ? 'on' : 'off'); } catch (e) { /* not saved */ }
    });
  });

  document.body.insertAdjacentHTML('beforeend', `<dialog class="reader" id="reader"><div class="spread" id="spread"></div>
    <div class="ui" hidden><div class="closebar"><button type="button" class="x"><svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>Close chapter</button></div>
    <div class="under"><a href="#">Open on YouTube</a></div></div></dialog>`);
  const reader = document.getElementById('reader'), stage = document.getElementById('spread'), ui = reader.querySelector('.ui');
  const colour = bk => [...bk.classList].find(c => /^c\d$/.test(c));
  let cur = null;

  // The book in the middle of the screen: covers and blank pages. The top leaf's front is a copy of the shelf page.
  function build(bk) {
    const col = colour(bk);
    stage.className = 'spread ' + col;
    stage.innerHTML = `<div class="cov l"></div><div class="cov r"></div><div class="base l"></div><div class="base r"></div>
      <div class="leaf" data-k="2"><div class="face front"><div class="blank"></div></div><div class="face back"><div class="blank"></div></div></div>
      <div class="leaf" data-k="1"><div class="face front"><div class="blank"></div></div><div class="face back"><div class="blank"></div></div></div>
      <div class="leaf" data-k="0"><div class="face front"></div><div class="face back"><div class="blank"></div></div></div><div class="gutter"></div>`;
    const copy = bk.querySelector('.pg').cloneNode(true);
    copy.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
    const t = copy.querySelector('.turn'); t.replaceWith(Object.assign(document.createElement('span'), { className: 'turn', textContent: t.textContent }));
    copy.setAttribute('aria-hidden', 'true');
    stage.querySelector('.leaf[data-k="0"] .front').append(copy);
    const fr = document.createElement('div'); fr.className = 'frame ' + col; fr.hidden = true;
    fr.innerHTML = `<img src="${bk.dataset.poster}" alt="">`;
    ui.before(fr);
    reader.querySelector('.under a').href = bk.querySelector('.turn').href;
    reader.setAttribute('aria-label', bk.dataset.title);
    return fr;
  }
  function leafAnim(el, k) {
    const before = 30 - k, after = 40 + k;
    return el.animate([{ transform: 'rotateY(0deg)', zIndex: before }, { transform: 'rotateY(-90deg)', zIndex: before, offset: .5 }, { transform: 'rotateY(-90deg)', zIndex: after, offset: .5001 }, { transform: 'rotateY(-180deg)', zIndex: after }],
      { duration: 820, delay: k * 130, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'both' });
  }
  // FLIP: animate el from the rect "from" to where it sits now
  function flipFrom(el, from, opts) {
    const to = el.getBoundingClientRect(), base = getComputedStyle(el).transform, pre = base === 'none' ? '' : base;
    const dx = (from.left + from.width / 2) - (to.left + to.width / 2), dy = (from.top + from.height / 2) - (to.top + to.height / 2);
    return el.animate([{ transform: `translate(${dx}px, ${dy}px) ${pre} scale(${from.width / to.width}, ${from.height / to.height})` }, { transform: base }], { fill: 'both', ...opts });
  }
  function play(fr, bk) {
    const f = document.createElement('iframe'); f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.src = 'https://www.youtube-nocookie.com/embed/' + bk.dataset.yt + '?autoplay=1&playsinline=1&rel=0';
    f.title = bk.dataset.title; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true; fr.append(f);
  }
  const done = a => a.finished.catch(() => {}); // a cancelled animation (closed early) just stops

  async function open(bk) {
    const fr = build(bk); reader.showModal(); document.body.style.overflow = 'hidden';
    const me = cur = { bk, fr };
    if (still.matches) { stage.hidden = true; fr.hidden = false; ui.hidden = false; play(fr, bk); reader.querySelector('.x').focus(); bk.classList.add('away'); return; }
    stage.hidden = false; ui.hidden = true;
    const leaves = [...stage.querySelectorAll('.leaf')], left = [...stage.querySelectorAll('.cov.l, .base.l')];
    leaves.forEach(l => l.style.zIndex = 30 - l.dataset.k); left.forEach(e => e.style.opacity = 0);
    // 1. lift: the closed book (the right half of the spread) starts exactly over its tile
    const r = stage.querySelector('.base.r');
    const from = (() => { const t = bk.querySelector('.bind').getBoundingClientRect(), rr = r.getBoundingClientRect(), sr = stage.getBoundingClientRect();
      const sx = t.width / rr.width, sy = t.height / rr.height; return { left: t.left - (rr.left - sr.left) * sx, top: t.top - (rr.top - sr.top) * sy, width: sr.width * sx, height: sr.height * sy }; })();
    me.anims = [flipFrom(stage, from, { duration: 480, easing: 'cubic-bezier(.3,.8,.3,1)' })];
    bk.classList.add('away'); await done(me.anims[0]); if (cur !== me) return;
    // 2. the pages turn
    if (sound) { try { sfx.currentTime = 0; sfx.play().catch(() => {}); } catch (e) { /* no audio */ } }
    const turns = leaves.map(l => leafAnim(l, +l.dataset.k));
    me.anims.push(...turns, ...left.map(e => e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, delay: 330, fill: 'both' })));
    await Promise.all(turns.map(done)); if (cur !== me) return;
    // 3. the open book morphs into the video frame
    const sr = stage.getBoundingClientRect(); fr.hidden = false;
    const morph = flipFrom(fr, sr, { duration: 520, easing: 'cubic-bezier(.5,0,.2,1)' });
    me.anims.push(morph, stage.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'both' }));
    await done(morph); if (cur !== me) return;
    play(fr, bk); ui.hidden = false; reader.querySelector('.x').focus();
  }
  function close() {
    if (!cur) return;
    const { bk, fr, anims = [] } = cur; cur = null;
    anims.forEach(a => a.cancel());
    try { sfx.pause(); } catch (e) { /* no audio */ }
    fr.remove(); ui.hidden = true; stage.innerHTML = '';
    reader.close(); document.body.style.overflow = ''; bk.classList.remove('away'); bk.querySelector('.turn').focus();
  }
  reader.addEventListener('cancel', e => { e.preventDefault(); close(); });
  reader.addEventListener('click', e => { if (e.target === reader) close(); });
  reader.querySelector('.x').addEventListener('click', close);
  books.forEach(bk => bk.querySelector('.turn').addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return; // let people open YouTube in a new tab
    e.preventDefault(); open(bk);
  }));
})();
