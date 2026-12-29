import { PLACES } from '../../../site/places';
import { rankCommands } from '../rankCommands';

/** The words that must find each section before any other. */
const FIRST_FOR = {
  overlays: 'sheet menu popover tooltip dialog confirm modal sheets glasssheet drawer',
  status: 'toast progress spinner skeleton loading toasts snackbar',
  fields: 'input select email',
  choices: 'toggle checkbox',
  bench: 'refraction lens ior bezel',
  theme: 'accent colour color css picker',
  install: 'npm',
  navigation: 'tabs accordion badge',
  ranges: 'slider',
  buttons: 'button ghost',
};

describe('the sections in the search of the playground', () => {
  it.each(
    Object.entries(FIRST_FOR).flatMap(([id, words]) => words.split(' ').map((word) => [word, id])),
  )('finds "%s" in the section "%s" first', (word, expected) => {
    const [first] = rankCommands(PLACES, word);

    expect(first?.id).toBe(expected);
  });

  it('leaves "dark" to the appearance setting', () => {
    const found = rankCommands(PLACES, 'dark');

    expect(found).toEqual([]);
  });

  it('gives every section its own id', () => {
    const ids = PLACES.map(({ id }) => id);

    const unique = new Set(ids);

    expect(unique.size).toBe(ids.length);
  });
});
