import { useRef, useState } from "react";
import { Minus, Plus, RotateCcw, Maximize2, Minimize2 } from "lucide-react";
import shapes from "./venue-shapes.json";
import snapshot from "./seat-data.json";

export type OpenMap = (
  section?: string,
  row?: string,
  from?: number,
  count?: number,
) => void;
export const mapped = Object.keys(snapshot);
const points = snapshot as unknown as Record<
  string,
  [number, number, number, number, string][]
>;
const sequence = ["107B", ...mapped.filter((s) => s !== "107B")];
export const groups = sequence.flatMap((section) => {
  const runs: {
    section: string;
    row: number;
    from: number;
    to: number;
    kind: string;
  }[] = [];
  for (const [row, number, , , kind] of points[section]) {
    if (kind === "unavailable" || kind === "selected") continue;
    const previous = runs.at(-1);
    if (
      previous &&
      previous.row === row &&
      previous.to + 1 === number &&
      previous.kind === kind
    )
      previous.to = number;
    else runs.push({ section, row, from: number, to: number, kind });
  }
  return runs;
});

type Pose = { z: number; x: number; y: number };
const initial: Pose = { z: 1, x: 0, y: 0 };
export function VenueMap({
  openMap,
  section,
}: {
  openMap: OpenMap;
  section: string;
}) {
  const [pose, setPose] = useState(initial);
  const [expanded, setExpanded] = useState(false);
  const [note, setNote] = useState("");
  const view = useRef<HTMLDivElement>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(false);
  const first = useRef({ x: 0, y: 0, d: 1, base: initial });
  function middle() {
    const [a, b] = Array.from(fingers.current.values());
    return b
      ? {
          x: (a.x + b.x) / 2,
          y: (a.y + b.y) / 2,
          d: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        }
      : { ...a, d: 1 };
  }
  function zoom(level: number, x = 0, y = 0, dx = 0, dy = 0, base = pose) {
    const z = Math.max(1, Math.min(5, level)),
      ratio = z / base.z;
    const el = view.current!;
    const clip = (v: number, size: number) =>
      Math.max((-size * (z - 1)) / 2, Math.min((size * (z - 1)) / 2, v));
    setPose({
      z,
      x: clip(base.x * ratio + x * (1 - ratio) + dx, el.clientWidth),
      y: clip(base.y * ratio + y * (1 - ratio) + dy, el.clientHeight),
    });
  }
  function release(id: number) {
    fingers.current.delete(id);
    if (fingers.current.size) first.current = { ...middle(), base: pose };
  }
  function choose(name: string) {
    if (moved.current) return;
    if (mapped.includes(name)) {
      setNote("");
      openMap(name);
      return;
    }
    setNote(name + " · No seat details in this capture");
  }
  return (
    <div className={"arena" + (expanded ? " expanded" : "")}>
      <div
        className="arenaViewport"
        ref={view}
        onPointerDown={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          if (!fingers.current.size) moved.current = false;
          fingers.current.set(e.pointerId, {
            x: e.clientX - rect.left - rect.width / 2,
            y: e.clientY - rect.top - rect.height / 2,
          });
          if (fingers.current.size > 1) moved.current = true;
          first.current = { ...middle(), base: pose };
        }}
        onPointerMove={(e) => {
          if (!fingers.current.has(e.pointerId)) return;
          const rect = e.currentTarget.getBoundingClientRect();
          fingers.current.set(e.pointerId, {
            x: e.clientX - rect.left - rect.width / 2,
            y: e.clientY - rect.top - rect.height / 2,
          });
          const { x, y, d, base } = first.current,
            next = middle();
          if (
            Math.hypot(next.x - x, next.y - y) > 4 ||
            fingers.current.size > 1
          )
            moved.current = true;
          if (moved.current) {
            e.currentTarget.setPointerCapture(e.pointerId);
            zoom((base.z * next.d) / d, x, y, next.x - x, next.y - y, base);
          }
        }}
        onPointerUp={(e) => release(e.pointerId)}
        onPointerCancel={(e) => release(e.pointerId)}
        onPointerLeave={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId))
            release(e.pointerId);
        }}
      >
        <svg
          viewBox="0 0 10240 7680"
          aria-label="Los Angeles Memorial Coliseum seating plan"
          style={{
            transform:
              "translate3d(" +
              pose.x +
              "px," +
              pose.y +
              "px,0) scale(" +
              pose.z +
              ")",
          }}
        >
          <rect
            x="70"
            y="60"
            width="9990"
            height="7540"
            rx="3750"
            fill="white"
            stroke="#d6d8df"
            strokeWidth="20"
          />
          {shapes.map((s) => {
            const active = mapped.includes(s.name),
              focus = s.name === section;
            return (
              <g
                key={s.name}
                className={
                  (active ? "mappedBlock " : "") + (focus ? "pickedBlock" : "")
                }
                onClick={() => choose(s.name)}
                role={active ? "button" : undefined}
                aria-label={active ? "Open section " + s.name : undefined}
                tabIndex={active ? 0 : undefined}
                onKeyDown={(e) => {
                  if (active && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    openMap(s.name);
                  }
                }}
              >
                <title>{s.name}</title>
                <path
                  d={s.path}
                  fill={active ? (focus ? "#1038aa" : "#2d58de") : "#d8dce5"}
                  stroke="white"
                  style={{ strokeWidth: 11 }}
                />
                {s.size >= 88 && (
                  <text
                    x={s.x}
                    y={s.y + s.size * 0.65}
                    transform={
                      "rotate(" + s.rotate + " " + s.x + " " + s.y + ")"
                    }
                    fill={active ? "white" : "#5a6575"}
                    textAnchor="middle"
                    fontWeight="600"
                    fontSize={Math.min(s.size, 165)}
                    pointerEvents="none"
                  >
                    {s.name.split(" - ")[0]}
                  </text>
                )}
              </g>
            );
          })}
          <rect x="6810" y="2950" width="540" height="1510" fill="#20232a" />
          <text
            transform="translate(7000 3705) rotate(90)"
            textAnchor="middle"
            fontSize="240"
            fill="white"
            fontWeight="700"
          >
            STAGE
          </text>
        </svg>
      </div>
      <button
        className="arenaExpand"
        aria-label={expanded ? "Collapse venue" : "Expand venue"}
        onClick={() => {
          setExpanded(!expanded);
          setPose(initial);
          setNote("");
        }}
      >
        {expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
        {expanded ? "Collapse" : "Expand"}
      </button>
      <div className="arenaControls">
        <button
          aria-label="Zoom in"
          onClick={() => zoom(pose.z + 1)}
          disabled={pose.z >= 5}
        >
          <Plus />
        </button>
        <button
          aria-label="Zoom out"
          onClick={() => zoom(pose.z - 1)}
          disabled={pose.z <= 1}
        >
          <Minus />
        </button>
        <button
          aria-label="Reset map"
          onClick={() => {
            setPose(initial);
            setNote("");
          }}
        >
          <RotateCcw size={17} />
        </button>
      </div>
      {note && (
        <button className="arenaNote" onClick={() => setNote("")}>
          {note} ×
        </button>
      )}
    </div>
  );
}
