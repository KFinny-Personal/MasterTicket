// A browser Back or iOS edge gesture should dismiss the visible sheet first.
// Keep the underlying event or ticket marker for the next Back action.
export function showLayer(dialog: HTMLDialogElement) {
  dialog.showModal();
  const { ticketPreview, eventPreview, orderDetails } = history.state ?? {};
  const marker = { ticketPreview, eventPreview, orderDetails, previewLayer: true };
  try {
    if (history.state?.previewLayer) history.replaceState(marker, "");
    else history.pushState(marker, "");
  } catch {
    return () => dialog.close();
  }

  function pop() {
    // Let the same cancel/close handlers run as Escape on a native dialog.
    if (dialog.open) {
      dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
      dialog.close();
    }
    dispose();
  }
  let disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true;
    window.removeEventListener("popstate", pop);
    dialog.removeEventListener("close", dispose);
    if (history.state?.previewLayer) history.back();
  }
  window.addEventListener("popstate", pop);
  dialog.addEventListener("close", dispose);
  return () => {
    dispose();
    dialog.close();
  };
}
