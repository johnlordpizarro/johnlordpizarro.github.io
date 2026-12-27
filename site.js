const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const player = $('#player');

/* Muted previews: home loops play while on screen, work cards while hovered or focused */
const loopWatcher = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => {
  if (isIntersecting && !calm.matches && !player?.open) target.play().catch(() => {});
  else target.pause();
}), { threshold: 0.25 });
const loops = $$('video[data-auto]');
loops.forEach((v) => loopWatcher.observe(v));

$$('.card').forEach((card) => {
  const v = $('video', card);
  const start = () => { if (!calm.matches) v.play().then(() => card.classList.add('on')).catch(() => {}); };
  const stop = () => { card.classList.remove('on'); v.pause(); };
  card.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') start(); });
  card.addEventListener('pointerleave', stop);
  card.addEventListener('focus', () => { if (card.matches(':focus-visible')) start(); });
  card.addEventListener('blur', stop);
});

/* Filter on the work page */
let kind = 'All';
const filter = $('.filter');
if (filter) {
  filter.hidden = false;
  filter.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    kind = b.dataset.kind;
    $$('button', filter).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    $$('.cards li').forEach((li) => { li.hidden = kind !== 'All' && li.dataset.k !== kind; });
  });
}

/* Player: one full video at a time, with sound */
if (player) {
  const work = JSON.parse($('#work-data').textContent);
  const feed = $('#feed'), sound = $('#sound');
  let muted = false, opener = null, watcher = null, shown = 0;

  const open = (id) => {
    const list = work.filter((w) => kind === 'All' || w.kind === kind);
    shown = list.findIndex((w) => w.id === id);
    opener = document.activeElement;
    feed.innerHTML = list.map((w, i) => `<section class="player-item" data-i="${i}">
      <video src="media/${w.id}.mp4" poster="media/${w.id}.jpg" playsinline loop controls preload="none" aria-label="${w.title}"></video>
      <p><b>${w.title}</b>${w.page ? `<a href="${w.page}">About this video</a>` : `${w.kind}, ${w.time}`}</p></section>`).join('');
    player.showModal();
    loops.forEach((v) => v.pause());
    feed.children[shown].scrollIntoView({ behavior: 'instant' });
    feed.focus({ preventScroll: true });
    watcher = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => {
      const v = $('video', target);
      if (!isIntersecting) { v.pause(); return; }
      shown = Number(target.dataset.i);
      v.muted = muted;
      v.play().catch(() => {});
    }), { root: feed, threshold: 0.6 });
    [...feed.children].forEach((s) => watcher.observe(s));
  };
  const step = (by) => feed.children[shown + by]?.scrollIntoView({ behavior: 'instant' });

  document.addEventListener('click', (e) => {
    const link = e.target.closest('[data-open]');
    if (!link || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    open(link.dataset.open);
  });
  $('[data-close]').addEventListener('click', () => player.close());
  $$('[data-step]').forEach((b) => b.addEventListener('click', () => step(Number(b.dataset.step))));
  sound.addEventListener('click', () => {
    muted = !muted;
    sound.textContent = muted ? 'Unmute' : 'Mute';
    $$('video', feed).forEach((v) => { v.muted = muted; });
  });
  player.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    step(e.key === 'ArrowDown' ? 1 : -1);
  });
  player.addEventListener('close', () => {
    watcher?.disconnect();
    feed.innerHTML = '';
    opener?.focus({ preventScroll: true });
    loops.forEach((v) => { loopWatcher.unobserve(v); loopWatcher.observe(v); });
  });
}

/* Contact: write the email from the form, in the visitor's own email app */
const brief = $('#brief');
if (brief) {
  const copy = $('#copy'), said = $('.copied');
  const sync = () => $$('[data-for]', brief).forEach((el) => { el.hidden = el.dataset.for !== brief.elements.Type.value; });
  brief.addEventListener('change', sync);
  sync();
  brief.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = new FormData(brief);
    const job = data.get('Type') === 'Job';
    const lines = [data.get('About').trim()];
    if (!job) ['Posted on', 'Needed by'].forEach((k) => { if (data.get(k).trim()) lines.push(`${k}: ${data.get(k).trim()}`); });
    lines.push(data.get('Name').trim());
    const subject = `${job ? 'Job' : 'Video project'} from ${data.get('Name').trim()}`;
    location.href = `mailto:${copy.dataset.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\r\n\r\n'))}`;
  });
  if (navigator.clipboard) {
    copy.hidden = false;
    copy.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(copy.dataset.email); said.textContent = 'Copied'; }
      catch { said.textContent = 'Couldn’t copy. Select the address instead.'; }
    });
  }
}
