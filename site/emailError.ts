/**
 * The advice for the first problem in an email address, or nothing when the address is fine.
 * Spaces around the address do not count, because an email input takes them out itself.
 */
export function emailError(value: string): string | undefined {
  const address = value.trim();
  if (!address) return 'Enter your email address';
  if (/\s/.test(address)) return 'Take out the spaces';

  const [name, domain, ...rest] = address.split('@');
  if (domain === undefined) return 'Add an @, as in nadia@example.com';
  if (rest.length > 0) return 'Use only one @';
  if (!name) return 'Add the part before the @';

  if (!domain) return 'Add the part after the @, as in example.com';
  if (domain.startsWith('.')) return 'Add the part before the dot, as in example.com';
  const hasDotInside = /[^.]\.[^.]/.test(domain);
  if (!hasDotInside) return 'Add the part after the dot, as in example.com';
  return undefined;
}
