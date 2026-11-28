export interface Point {
  readonly x: number;
  readonly y: number;
}

export const pointOf = ({ clientX, clientY }: Pick<MouseEvent, "clientX" | "clientY">): Point => ({
  x: clientX,
  y: clientY,
});

export const trackPointer = (onMove: (pointer: Point) => void) => {
  const tracking = new AbortController();
  const track = (event: DragEvent) => onMove(pointOf(event));
  for (const type of ["dragenter", "dragover"] as const)
    window.addEventListener(type, track, { capture: true, signal: tracking.signal });
  return () => tracking.abort();
};
