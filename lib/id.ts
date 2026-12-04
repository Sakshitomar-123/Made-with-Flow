/**
 * Tiny id generator (no uuid dependency needed for a POC).
 */
let counter = 0;

export function nanoid(prefix = ''): string {
  counter += 1;
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}${Date.now().toString(36)}${counter.toString(36)}${rand}`;
}
