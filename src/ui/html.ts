/**
 * Escape text before putting it into innerHTML. Group names, stimulus labels
 * and other strings can come from an experiment file opened in the free lab,
 * so they must never be interpreted as HTML (a shared file could otherwise
 * run code in the student's browser).
 */
const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function esc(value: unknown): string {
  return String(value).replace(/[&<>"']/g, (c) => ENTITIES[c] as string);
}
