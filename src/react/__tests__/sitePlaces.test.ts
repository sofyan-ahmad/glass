import { PLACES } from '../../../site/places';
import { rankCommands } from '../rankCommands';

describe('the sections in the search of the playground', () => {
  it.each([
    ['sheet', 'overlays'],
    ['menu', 'overlays'],
    ['popover', 'overlays'],
    ['tooltip', 'overlays'],
    ['dialog', 'overlays'],
    ['confirm', 'overlays'],
    ['modal', 'overlays'],
    ['toast', 'status'],
    ['progress', 'status'],
    ['spinner', 'status'],
    ['skeleton', 'status'],
    ['loading', 'status'],
    ['input', 'fields'],
    ['select', 'fields'],
    ['email', 'fields'],
    ['toggle', 'choices'],
    ['refraction', 'bench'],
    ['accent', 'theme'],
    ['colour', 'theme'],
    ['color', 'theme'],
    ['css', 'theme'],
    ['npm', 'install'],
    ['lens', 'bench'],
    ['tabs', 'navigation'],
    ['accordion', 'navigation'],
    ['slider', 'ranges'],
    ['button', 'buttons'],
    ['checkbox', 'choices'],
  ])('finds "%s" in the section "%s" first', (word, expected) => {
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
