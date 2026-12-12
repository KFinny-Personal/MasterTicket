// A browser Back or iOS edge gesture should dismiss the visible sheet first.
// Keep the underlying event or ticket marker for the next Back action.
let nextLayer = 0;

export function showLayer(dialog: HTMLDialogElement) {
  dialog.showModal();
  const { orderDetails, ticketPreview, eventPreview } = history.state ?? {};
  const marker = { orderDetails, ticketPreview, eventPreview, previewLayer: ++nextLayer };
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
  function closed() {
    // A close event may be queued before the same element reopens.
    if (!dialog.open) dispose();
  }
  let disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true;
    window.removeEventListener("popstate", pop);
    dialog.removeEventListener("close", closed);
    // A replacement dialog can reuse this entry during a React effect remount.
    queueMicrotask(() => {
      if (history.state?.previewLayer === marker.previewLayer) history.back();
    });
  }
  window.addEventListener("popstate", pop);
  dialog.addEventListener("close", closed);
  return () => {
    dispose();
    dialog.close();
  };
}
