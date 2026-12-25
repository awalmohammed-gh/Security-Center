/** Reads a comma-separated list from an address. Values that do not exist are dropped. */
export function parseList<T extends string>(text: string | null, allowed: readonly T[]): T[] {
  const given = text?.split(",") ?? [];
  return allowed.filter((value) => given.includes(value));
}

/** Applies changes to the query of an address. An empty value removes its filter. */
export function changeQuery(query: string, changes: Record<string, string | string[] | undefined>): string {
  const params = new URLSearchParams(query);
  for (const [name, value] of Object.entries(changes)) {
    const text = Array.isArray(value) ? value.join(",") : value?.trim();
    if (text) params.set(name, text);
    else params.delete(name);
  }
  // Commas may stand as they are. They keep the address readable.
  const next = params.toString().replaceAll("%2C", ",");
  return next && `?${next}`;
}
