import geometry from "./seat-data.json";

// Inclusive blue runs in the Dec 11 capture. Coordinates and seat numbers come
// from the saved venue geometry, whose seat numbers decrease from left to right.
export const dec11OpenRuns = [
  { row: 4, from: 5, to: 5 },
  { row: 5, from: 10, to: 10 },
  { row: 6, from: 3, to: 8 },
  { row: 7, from: 4, to: 14 },
  ...[8, 9, 10, 11, 12].map((row) => ({ row, from: 1, to: 14 })),
  { row: 15, from: 10, to: 10 },
];
export const dec11Selection = { row: 6, from: 9, to: 14 };
export const dec11SelectedCount = dec11Selection.to - dec11Selection.from + 1;
export const dec11OpenCount = dec11OpenRuns.reduce((count, run) => count + run.to - run.from + 1, 0);

export type Point = [number, number, number, number, string];
const historical = geometry as unknown as Record<string, Point[]>;
function capturedColor(row: number, seat: number) {
  if (row === 16 && (seat === 4 || seat === 5)) return "pink";
  if (row > 15) return "unknown";
  if (row === dec11Selection.row && seat >= dec11Selection.from && seat <= dec11Selection.to)
    return "selected";
  return dec11OpenRuns.some((run) => row === run.row && seat >= run.from && seat <= run.to)
    ? "available"
    : "unavailable";
}

export const sections: Record<string, Point[]> = {
  ...historical,
  "107B": historical["107B"].map(([row, seat, x, y]) =>
    [row, seat, x, y, capturedColor(row, seat)]),
};
export function isOffered(kind: string) {
  return kind === "available" || kind === "resale";
}
export function snapshotDate(section: string) {
  return section === "107B" ? "Dec 11" : "Dec 10";
}
