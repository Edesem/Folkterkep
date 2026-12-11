/**
 * data/hidden-films.json: films whose YouTube video is private or deleted, so they give the viewer
 * nothing. Each entry is `{ "id": "<YouTube id>", "reason": "<why>" }`. The build drops them.
 */
export function parseHiddenFilms(json: unknown): string[] {
  if (!Array.isArray(json)) throw new Error('hidden-films.json must be a list');
  const ids = new Set<string>();
  for (const e of json as unknown[]) {
    const { id, reason } = (e ?? {}) as { id?: unknown; reason?: unknown };
    if (typeof id !== 'string' || !id) throw new Error('hidden-films.json: every entry needs an id');
    if (typeof reason !== 'string' || !reason) throw new Error(`hidden-films.json: ${id} needs a reason`);
    if (ids.has(id)) throw new Error(`hidden-films.json: duplicate id ${id}`);
    ids.add(id);
  }
  return [...ids];
}
