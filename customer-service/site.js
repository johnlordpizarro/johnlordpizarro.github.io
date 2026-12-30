const copy = document.querySelector('#copy'), said = document.querySelector('#said');
if (navigator.clipboard) {
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(copy.dataset.email); copy.textContent = said.textContent = 'Email copied'; }
    catch { copy.textContent = said.textContent = 'Couldn’t copy'; }
    setTimeout(() => { copy.textContent = 'Copy email'; said.textContent = ''; }, 2500);
  });
}
