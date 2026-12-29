const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const player = $('#player');

/* Muted previews: home loops play while on screen. Work cards play while hovered or focused, or on touch screens while in view */
const loopWatcher = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => {
  if (isIntersecting && !calm.matches && !player?.open) target.play().catch(() => {});
  else target.pause();
}), { threshold: 0.25 });
const loops = $$('video[data-auto]');
loops.forEach((v) => loopWatcher.observe(v));

const touch = matchMedia('(hover: none)').matches && !navigator.connection?.saveData;
const cardWatcher = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => {
  if (isIntersecting && !player?.open) target.preview.start();
  else target.preview.stop();
}), { threshold: 0.8 });
$$('.card').forEach((card) => {
  const v = $('video', card);
  const start = () => { if (!calm.matches) v.play().then(() => card.classList.add('on')).catch(() => {}); };
  const stop = () => { card.classList.remove('on'); v.pause(); };
  card.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') start(); });
  card.addEventListener('pointerleave', stop);
  card.addEventListener('focus', () => { if (card.matches(':focus-visible')) start(); });
  card.addEventListener('blur', stop);
  if (touch) cardWatcher.observe(card);
  card.preview = { start, stop };
});

/* Filter on the work page */
let kind = 'All';
const filter = $('.filter');
if (filter) {
  filter.hidden = false;
  const choose = (b) => {
    kind = b.dataset.kind;
    $$('button', filter).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    $$('.cards li').forEach((li) => { li.hidden = kind !== 'All' && li.dataset.k !== kind; });
  };
  // The address keeps the filter, so work.html#animation opens on the animation videos.
  const fromAddress = () => choose($$('button', filter).find((b) => b.dataset.slug === location.hash.slice(1)) ?? $('button', filter));
  filter.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    choose(b);
    history.replaceState(history.state, '', b.dataset.kind === 'All' ? location.pathname : `#${b.dataset.slug}`);
  });
  addEventListener('hashchange', fromAddress);
  fromAddress();
}

/* Home: arrow and page keys move through the feed even before anything in it is focused */
const reel = $('.reel');
if (reel) document.addEventListener('keydown', (e) => {
  const by = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key];
  if (!by || e.ctrlKey || e.metaKey || e.altKey || player?.open || reel.contains(document.activeElement)) return;
  e.preventDefault();
  reel.scrollBy({ top: by * reel.clientHeight, behavior: calm.matches ? 'instant' : 'smooth' });
});

/* Player: one full video at a time, with sound */
if (player) {
  const work = JSON.parse($('#work-data').textContent);
  const feed = $('#feed'), sound = $('#sound');
  let muted = false, opener = null, watcher = null, shown = 0;

  const steps = $$('[data-step]');
  const markEnds = () => steps.forEach((b) => { b.disabled = !feed.children[shown + Number(b.dataset.step)]; });
  if (history.state?.player) history.replaceState(null, ''); // left over from a reload

  const open = (id) => {
    const list = work.filter((w) => kind === 'All' || w.kind === kind);
    shown = list.findIndex((w) => w.id === id);
    opener = document.activeElement;
    feed.innerHTML = list.map((w, i) => `<section class="player-item" data-i="${i}">
      <video src="media/${w.id}.mp4" poster="media/${w.id}.jpg" playsinline loop controls preload="none" aria-label="${w.title}"></video>
      <p><b>${w.title}</b>${w.page ? `<a href="${w.page}">About this video</a>` : `${w.kind}, ${w.time}`}</p></section>`).join('');
    player.showModal();
    history.pushState({ player: true }, ''); // so the phone's Back button closes the player, not the page
    $$('.card').forEach((card) => card.preview.stop());
    markEnds();
    loops.forEach((v) => v.pause());
    feed.children[shown].scrollIntoView({ behavior: 'instant' });
    feed.focus({ preventScroll: true });
    watcher = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => {
      const v = $('video', target);
      if (!isIntersecting) { v.pause(); return; }
      shown = Number(target.dataset.i);
      markEnds();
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
  addEventListener('popstate', () => { if (player.open) player.close(); });
  steps.forEach((b) => b.addEventListener('click', () => step(Number(b.dataset.step))));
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
    if (history.state?.player) history.back();
    feed.innerHTML = '';
    opener?.focus({ preventScroll: true });
    loops.forEach((v) => { loopWatcher.unobserve(v); loopWatcher.observe(v); });
  });
}

/* Contact: write the email from the form, in the visitor's own email app */
const brief = $('#brief');
if (brief) {
  const copy = $('#copy'), said = $('.copied'), copyMessage = $('#copy-message');
  let message = '';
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
    const body = lines.join('\r\n\r\n');
    const subject = `${job ? 'Job' : 'Video project'} from ${data.get('Name').trim()}`;
    location.href = `mailto:${copy.dataset.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    // Many computers have no email app set up, and then the line above does nothing.
    $('#gmail').href = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(copy.dataset.email)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    message = `To: ${copy.dataset.email}\nSubject: ${subject}\n\n${lines.join('\n\n')}`;
    copyMessage.textContent = 'Copy the message';
    $('#fallback').hidden = false;
  });
  if (!navigator.clipboard) copyMessage.hidden = true;
  copyMessage.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(message); copyMessage.textContent = 'Message copied'; }
    catch { copyMessage.textContent = 'Couldn’t copy'; }
  });
  if (navigator.clipboard) {
    copy.hidden = false;
    copy.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(copy.dataset.email); said.textContent = 'Copied'; }
      catch { said.textContent = 'Couldn’t copy. Select the address instead.'; }
    });
  }
}
