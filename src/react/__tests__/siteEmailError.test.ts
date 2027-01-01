import { emailError } from '../../../site/emailError';

const PART_AFTER_DOT = 'Add the part after the dot, as in example.com';

describe('the advice for the email example of the playground', () => {
  it.each([
    ['', 'Enter your email address'],
    ['   ', 'Enter your email address'],
    ['na dia@example.com', 'Take out the spaces'],
    ['na\tdia@example.com', 'Take out the spaces'],
    ['nadia', 'Add an @, as in nadia@example.com'],
    ['-5', 'Add an @, as in nadia@example.com'],
    ['a@@b.c', 'Use only one @'],
    ['a@b@c.d', 'Use only one @'],
    ['@', 'Add the part before the @'],
    ['@example.com', 'Add the part before the @'],
    ['nadia@', 'Add the part after the @, as in example.com'],
    ['nadia@.com', 'Add the part before the dot, as in example.com'],
    ['nadia@example', PART_AFTER_DOT],
    ['nadia@example.', PART_AFTER_DOT],
    ['nadia@a..b', PART_AFTER_DOT],
  ])('for "%s" is "%s"', (value, expected) => {
    const advice = emailError(value);

    expect(advice).toBe(expected);
  });

  it.each([
    ['a full address', 'nadia@example.com'],
    ['spaces around the address', '  nadia@example.com '],
    ['a name of 200 characters', `${'n'.repeat(200)}@example.com`],
  ])('is absent for %s', (_case, value) => {
    const advice = emailError(value);

    expect(advice).toBeUndefined();
  });
});
