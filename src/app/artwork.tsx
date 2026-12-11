import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Show } from "./events";

const summit = (process.env.NEXT_PUBLIC_BASE_PATH || "") + "/photos/summit.webp";

// Only fetch posters near the visible part of each nested scrolling rail.
export function Artwork({ show, children, label }: {
  show: Show;
  children?: ReactNode;
  label?: string;
}) {
  const box = useRef<HTMLSpanElement>(null);
  const [image, setImage] = useState("");
  const local = show.name === "John Summit" ? summit : "";
  useEffect(() => {
    if (local || !show.image) return;
    const img = new Image();
    img.onload = () => setImage(show.image);
    if (!window.IntersectionObserver) {
      img.src = show.image;
      return () => { img.onload = null; };
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      img.src = show.image;
    }, { rootMargin: "80px" });
    observer.observe(box.current!);
    return () => { img.onload = null; observer.disconnect(); };
  }, [show.image, local]);
  const src = local || (image === show.image ? image : "");
  return (
    <span ref={box} role={label ? "img" : undefined} aria-label={label}
      className={"picture" + (src ? "" : " artFallback")}
      style={src ? { backgroundImage: 'url("' + src + '")' } : undefined}
      data-initials={show.name.split(/\s+/).slice(0, 2).map(s => s[0]).join("").toUpperCase()}>
      {children}
    </span>
  );
}
