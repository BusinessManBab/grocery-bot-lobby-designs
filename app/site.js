import { authUrls, fetchMe, normalizeMe } from './login-ui.js';

async function copy(button) {
  const label = button.dataset.label || button.textContent;
  button.dataset.label = label;
  try {
    await navigator.clipboard.writeText(button.dataset.copyText);
    button.textContent = 'Copied';
  } catch {
    button.textContent = 'Select and copy';
  }
  clearTimeout(button.copyTimer);
  button.copyTimer = setTimeout(() => { button.textContent = label; }, 1800);
}

export function initPage() {
  document.addEventListener('click', event => {
    const button = event.target.closest?.('button[data-copy-text]');
    if (button) copy(button);
  });
  return globalThis.gbMe ? globalThis.gbMe.then(normalizeMe) : fetchMe(authUrls('', location.href));
}
