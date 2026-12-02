/** Normalised identity of a client name: case, spacing and punctuation are ignored. */
export function clientKey(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}
