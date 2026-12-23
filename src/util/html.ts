/**
 * Text → HTML. The screens are template strings written with innerHTML:
 * every value that does not come from the game's own source (track names
 * typed in the editor, anything read from storage or from the URL) goes
 * through `esc` first, so it is shown as text and never parsed as markup.
 */
const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function esc(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ENTITIES[c]);
}
