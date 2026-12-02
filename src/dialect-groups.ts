/** The dialect list's main-dialect toggles: each opens or closes the list of its sub-regions. */

/** Wire the `.group-toggle` buttons of `list`; `expanded` holds the main dialects whose sub-regions are open. */
export function wireGroupToggles(list: HTMLElement, expanded: Set<string>): void {
  list.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.group-toggle');
    if (!btn) return;
    const id = btn.dataset.group!;
    const open = !expanded.has(id);
    if (open) expanded.add(id);
    else expanded.delete(id);
    btn.setAttribute('aria-expanded', String(open));
    document.getElementById(`subs-${id}`)!.hidden = !open;
  });
}
