const copy = document.querySelector('#copy'), said = document.querySelector('#said');
if (navigator.clipboard) {
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(copy.dataset.email); copy.textContent = said.textContent = 'Email copied'; }
    catch { copy.textContent = said.textContent = 'Couldn’t copy'; }
    setTimeout(() => { copy.textContent = 'Copy email'; said.textContent = ''; }, 2500);
  });
}

/* Certificate viewer. The phone's Back button closes it too. */
const viewer = document.querySelector('#viewer'), sheet = viewer.querySelector('.sheet'), page = sheet.querySelector('img');
const zoom = document.querySelector('#zoom'), save = document.querySelector('#save');
const setZoom = (on) => {
  sheet.classList.toggle('big', on);
  zoom.setAttribute('aria-pressed', on);
  zoom.textContent = on ? 'Zoom out' : 'Zoom in';
  sheet.scrollLeft = on ? page.offsetWidth * 0.08 : 0;
};
if (history.state?.cert) history.replaceState(null, '');
for (const link of document.querySelectorAll('[data-view]')) {
  link.addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    const { view, title, kind, alt, size } = link.dataset;
    [page.width, page.height] = size.split(',').map(Number);
    page.src = `certificates/${view}.webp`;
    page.alt = alt;
    save.href = link.getAttribute('href');
    document.querySelector('#viewer-title').textContent = title;
    document.querySelector('#viewer-kind').textContent = kind;
    viewer.showModal();
    setZoom(false);
    sheet.scrollTop = 0;
    history.pushState({ cert: view }, '');
  });
}
zoom.addEventListener('click', () => setZoom(!sheet.classList.contains('big')));
page.addEventListener('click', () => setZoom(!sheet.classList.contains('big')));
// Going back removes the step added on opening, and the popstate below closes the viewer.
const shut = () => history.state?.cert ? history.back() : viewer.close();
document.querySelector('#close').addEventListener('click', shut);
viewer.addEventListener('click', (e) => { if (e.target === viewer) shut(); });
viewer.addEventListener('cancel', (e) => { e.preventDefault(); shut(); });
addEventListener('popstate', () => { if (viewer.open) viewer.close(); });
