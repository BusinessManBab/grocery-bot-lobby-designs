(() => {
  'use strict';
  const box = document.querySelector('.get-started');
  if (!box) return;
  const choices = [...box.querySelectorAll('[data-start-choice]')];
  choices.forEach(choice => choice.addEventListener('click', () => {
    choices.forEach(button => button.setAttribute('aria-pressed', String(button === choice)));
    box.querySelectorAll('[data-start-panel]').forEach(panel => {
      panel.hidden = panel.dataset.startPanel !== choice.dataset.startChoice;
    });
    box.querySelector('[role="status"]').textContent = '';
  }));
  box.querySelectorAll('[data-copy]').forEach(button => button.addEventListener('click', async () => {
    const field = document.getElementById(button.dataset.copy);
    const status = box.querySelector('[role="status"]');
    try {
      await navigator.clipboard.writeText(field.value);
      status.textContent = button.dataset.copy === 'start-command' ? 'Copied' : 'Prompt copied';
    } catch {
      field.hidden = false;
      field.focus();
      field.select();
      status.textContent = 'Select and copy the text with Ctrl+C or ⌘C.';
    }
  }));
})();
