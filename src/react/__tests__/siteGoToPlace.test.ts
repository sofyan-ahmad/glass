import { goToPlace } from '../../../site/places';

const scrollIntoView = vi.fn();

beforeEach(() => {
  // jsdom has no scrollIntoView.
  Element.prototype.scrollIntoView = scrollIntoView;
  document.body.innerHTML = `
    <button>Search</button>
    <section id="bench"><div><h1>Glass</h1></div></section>
    <article id="overlays" aria-labelledby="overlays-title">
      <header><h3 id="overlays-title">Overlays</h3></header>
      <button>Actions</button>
    </article>
    <section id="plain"><p>No heading</p></section>`;
  document.querySelector('button')!.focus();
});
afterEach(() => {
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
  scrollIntoView.mockReset();
  document.body.innerHTML = '';
  history.replaceState(null, '', location.pathname);
});

describe('going to a section from the search of the playground', () => {
  it('scrolls to the section and puts it in the address', () => {
    goToPlace('overlays');

    expect(scrollIntoView.mock.contexts).toEqual([document.getElementById('overlays')]);
    expect(location.hash).toBe('#overlays');
  });

  it.each([
    ['overlays', 'Overlays'],
    ['bench', 'Glass'],
  ])('moves focus to the heading of "%s", which Tab does not stop at', (id, name) => {
    goToPlace(id);

    expect(document.activeElement).toHaveTextContent(name);
    expect(document.activeElement?.tagName).toMatch(/^H[1-3]$/);
    expect(document.activeElement).toHaveAttribute('tabindex', '-1');
  });

  it('moves focus to the section itself when it has no heading', () => {
    goToPlace('plain');

    expect(document.getElementById('plain')).toHaveFocus();
  });

  it('leaves focus and the address alone when there is no such section', () => {
    const before = document.activeElement;

    expect(() => goToPlace('missing')).not.toThrow();

    expect(document.activeElement).toBe(before);
    expect(location.hash).toBe('');
  });
});
