/**
 * Checks whether `query` matches at the start of `text` or at a word boundary
 * (preceded by a non-alphanumeric character). Prevents compound-word suffix
 * collisions such as "milk" matching "Buttermilk".
 */
export function matchesWordPrefix(
  text: string | null | undefined,
  query: string
): boolean {
  if (!text) return false;
  const trimmed = query.trim();
  if (!trimmed) return true;
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${escaped}`, "i").test(text);
}
