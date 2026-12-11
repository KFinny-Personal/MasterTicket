import { Children, useLayoutEffect, useRef } from "react";
import type { PointerEvent, ReactNode } from "react";

type CarouselProps = {
  index: number;
  onChange: (index: number) => void;
  onBack: () => void;
  children: ReactNode;
};

type Drag = {
  id: number;
  x: number;
  y: number;
  width: number;
  origin: number;
  atEdge: boolean;
  axis: "pending" | "back" | "horizontal";
  samples: { x: number; time: number }[];
};

function translate(page: number) {
  return `translate3d(${-100 * page}%, 0, 0)`;
}

function clamp(page: number, last: number) {
  return Math.max(0, Math.min(last, page));
}

function settle(track: HTMLDivElement, page: number, duration = 320) {
  track.style.transition =
    !track.style.transform || matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "none"
      : `transform ${duration}ms cubic-bezier(.2,.76,.22,1)`;
  track.style.transform = translate(page);
}

export function TicketCarousel({ index, onChange, onBack, children }: CarouselProps) {
  const slides = Children.toArray(children);
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const duration = useRef(320);

  // Keep programmatic navigation and swipes on the same controlled page.
  useLayoutEffect(() => {
    drag.current = null;
    settle(track.current!, index, duration.current);
    duration.current = 320;
  }, [index, slides.length]);

  function cancel() {
    drag.current = null;
    settle(track.current!, index, 230);
  }

  function start(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary) {
      if (drag.current) cancel();
      return;
    }
    if (e.button !== 0 || drag.current) return;
    // Pointer capture would redirect a mouse click on the price link to the rail.
    if (e.target instanceof Element && e.target.closest("a, button")) return;
    const rail = track.current!;
    const viewport = e.currentTarget.getBoundingClientRect();
    const rect = rail.getBoundingClientRect();
    const width = rect.width;
    const left = viewport.left + (viewport.width - width) / 2;
    if (!width) return;

    // Grab the in-flight card at its presented position, not its destination.
    const origin = (left - rect.left) / width;
    rail.style.transition = "none";
    rail.style.transform = translate(origin);
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      width,
      origin,
      atEdge: e.clientX - viewport.left < 32,
      axis: "pending",
      samples: [{ x: e.clientX, time: e.timeStamp }],
    };
    if (e.isTrusted) e.currentTarget.setPointerCapture(e.pointerId);
  }

  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    if (d.axis === "pending") {
      const dy = e.clientY - d.y;
      if (Math.hypot(dx, dy) < 8) return;
      // Leave ambiguous diagonals and vertical movement to native scrolling.
      if (Math.abs(dx) < Math.abs(dy) * 1.35) return cancel();
      d.axis = d.atEdge && dx > 0 ? "back" : "horizontal";
    }
    if (d.axis === "back") return;

    const page = d.origin - dx / d.width;
    const bounded = clamp(page, slides.length - 1);
    const excess = page - bounded;
    const resistance = (0.4 * excess) / (1 + Math.abs(excess) * 2.5);
    track.current!.style.transform = translate(bounded + resistance);

    // Only the most recent motion counts toward a flick. A hold kills momentum.
    d.samples.push({ x: e.clientX, time: e.timeStamp });
    while (d.samples.length > 1 && e.timeStamp - d.samples[0].time > 100)
      d.samples.shift();
  }

  function finish(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (e.type !== "pointerup") return cancel();
    move(e);
    if (!drag.current) return;
    const dx = e.clientX - d.x;
    if (d.axis !== "horizontal") {
      cancel();
      // The visible sliver of a neighboring ticket doubles as a tap target.
      if (d.axis === "pending" && Math.abs(d.origin - index) < 0.01) {
        const view = e.currentTarget.getBoundingClientRect();
        const x = e.clientX - view.left;
        const inset = (view.width - d.width) / 2;
        if (x < inset && index > 0) onChange(index - 1);
        if (x > view.width - inset && index < slides.length - 1)
          onChange(index + 1);
      }
      if (d.axis === "back" && dx > 55 && dx > Math.abs(e.clientY - d.y) * 1.35)
        onBack();
      return;
    }
    const first = d.samples[0];
    const speed = (e.clientX - first.x) / Math.max(1, e.timeStamp - first.time);
    const flick = Math.abs(speed) > 0.5 && Math.abs(dx) > 24;
    const step = flick ? Math.sign(speed) : Math.abs(dx) > d.width * 0.25 ? Math.sign(dx) : 0;
    const next = clamp(index - step, slides.length - 1);
    if (next === index) return cancel();
    drag.current = null;
    duration.current = flick ? 245 : 320;
    onChange(next);
  }

  return (
    <div
      className="ticketViewport"
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={finish}
      onPointerCancel={finish}
      onLostPointerCapture={finish}
    >
      <div className="ticketTrack" ref={track}>
        {slides.map((child, i) => (
          <div
            className="ticketSlide"
            key={i}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${slides.length}`}
            aria-hidden={i !== index}
            inert={i !== index}
          >
            {child}
          </div>
        ))}
      </div>
    </div>
  );
}
