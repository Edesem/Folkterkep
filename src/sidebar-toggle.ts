/** The Filters button: folds the sidebar's filters away and back (a phone starts with them folded). */

/** `onChange` runs after each fold or unfold (main.ts re-places the map labels the sidebar covered). */
export function wireSidebarToggle(
  button: HTMLElement,
  sidebar: HTMLElement,
  startFolded: boolean,
  onChange: () => void,
): void {
  const set = (open: boolean) => {
    button.setAttribute('aria-expanded', String(open));
    sidebar.classList.toggle('collapsed', !open);
  };
  button.addEventListener('click', () => {
    set(button.getAttribute('aria-expanded') !== 'true');
    onChange();
  });
  if (startFolded) set(false);
}
