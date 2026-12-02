/** Screen-space label box; x/y is the top-left corner in pixels. */
export interface LabelBox {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  priority: number;
}

/**
 * Greedy label placement: labels are taken highest priority first and kept only if they don't
 * overlap (with `margin` px of breathing room) any label already kept. Returns the ids to show.
 */
export function declutter(boxes: LabelBox[], margin = 0): Set<string> {
  const kept: LabelBox[] = [];
  const order = [...boxes].sort((a, b) => b.priority - a.priority);
  for (const b of order) {
    const clash = kept.some(
      (k) =>
        b.x < k.x + k.w + margin && k.x < b.x + b.w + margin && b.y < k.y + k.h + margin && k.y < b.y + b.h + margin,
    );
    if (!clash) kept.push(b);
  }
  return new Set(kept.map((k) => k.id));
}
