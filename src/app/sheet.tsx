import { showLayer } from "./dialog-history";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export function Sheet({ title, close, children }: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = modal.current!;
    const viewport = window.visualViewport;
    function fitKeyboard() {
      if (!viewport || viewport.scale !== 1) return;
      dialog.style.height = Math.min(viewport.height, window.innerHeight) + "px";
      dialog.style.top = viewport.offsetTop + "px";
    }
    fitKeyboard();
    const dismiss = showLayer(dialog);
    dialog.querySelector<HTMLInputElement>('input[type="search"]')?.focus({ preventScroll: true });
    viewport?.addEventListener("resize", fitKeyboard);
    viewport?.addEventListener("scroll", fitKeyboard);
    return () => {
      viewport?.removeEventListener("resize", fitKeyboard);
      viewport?.removeEventListener("scroll", fitKeyboard);
      dismiss();
    };
  }, []);
  return (
    <dialog className="scrim" ref={modal} aria-label={title} onCancel={close}
      onClick={(e) => { if (e.target === e.currentTarget) close(); }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape") { e.preventDefault(); close(); }
      }}>
      <div className="sheet scroll">
        <header>
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}><X /></button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
