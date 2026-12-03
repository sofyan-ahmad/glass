/**
 * Opens a <dialog> as a modal. Feature-checked: older engines and jsdom lack showModal, so
 * there it only gets the `open` attribute (no top layer, no inert page).
 */
export function openDialog(dialog: HTMLDialogElement): void {
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
}

/** Closes a <dialog> opened with `openDialog`, with the same feature check. */
export function closeDialog(dialog: HTMLDialogElement): void {
  if (typeof dialog.close === 'function') dialog.close();
  else dialog.removeAttribute('open');
}

/** Whether the browser can open this dialog as a real modal (top layer, Esc, inert page). */
export const canShowModal = (dialog: HTMLDialogElement) => typeof dialog.showModal === 'function';
