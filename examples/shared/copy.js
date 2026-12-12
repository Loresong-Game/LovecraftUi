import { EldToast } from '../../src/lovecraft-ui.js';
import { instrumented } from './round.js';

// Browsers can deny clipboard access on file URLs or embedded pages.
export async function copyText(value, title) {
  window.__copied = value;
  if (instrumented) return;
  try {
    await navigator.clipboard.writeText(value);
    EldToast.show({ title, duration: 2 });
  } catch {
    const dialog = document.createElement('dialog');
    dialog.style.cssText = 'background:#13201f;color:#ecd7a6;border:1px solid #977750;padding:24px;font:16px "DM Sans",sans-serif';
    const field = document.createElement('textarea');
    field.readOnly = true;
    field.value = value;
    field.style.cssText = 'display:block;background:#091311;color:#e4dfc8;margin:16px 0;width:min(68vw,560px);height:140px;padding:10px';
    const close = document.createElement('button');
    close.textContent = 'Done';
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    dialog.append('Use Ctrl+C or ⌘C to copy the selection.', field, close);
    document.body.appendChild(dialog);
    dialog.showModal();
    field.select();
  }
}
