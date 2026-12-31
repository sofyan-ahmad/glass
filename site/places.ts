const words = (list: string) => list.split(' ');

/**
 * The sections of the page, for the search. The keywords are the names of the components in a
 * section, and the other words people type for them. The start of a word finds it too, so they
 * are plurals. The hint says what a section holds when its label does not.
 */
export const PLACES = [
  {
    id: 'bench',
    label: 'Lens bench',
    hint: 'Refraction',
    keywords: words('refraction snell ior index bezel depth glasslens'),
  },
  {
    id: 'theme',
    label: 'Theme',
    hint: 'Accent, blur, radius',
    keywords: words(
      'accents colours colors picker blur radius capsules css tokens customise customize',
    ),
  },
  {
    id: 'buttons',
    label: 'Buttons',
    keywords: words(
      'variants primary danger link compact ghost outline soft dashed success glassbutton',
    ),
  },
  {
    id: 'choices',
    label: 'Switch, checkbox, radio',
    keywords: words('toggles tick options glassswitch glasscheckbox glassradio'),
  },
  {
    id: 'overlays',
    label: 'Overlays',
    hint: 'Menu, popover, tooltip, sheet, confirm',
    keywords: words(
      'menus dropdowns popovers tooltips sheets drawers dialogs modals confirm alerts glassmenu glasspopover glasstooltip glasssheet glassconfirm',
    ),
  },
  {
    id: 'navigation',
    label: 'Tabs, tab bar, accordion',
    keywords: words(
      'navigation navbar faq disclosure collapse badge glasstabs glasstabbar glassaccordion',
    ),
  },
  {
    id: 'fields',
    label: 'Fields',
    hint: 'Input, select',
    keywords: words(
      'inputs text email selects forms labels hints errors validation glassinput glassselect',
    ),
  },
  {
    id: 'ranges',
    label: 'Segmented control and slider',
    keywords: words('range glasssegmented glassslider'),
  },
  {
    id: 'status',
    label: 'Status',
    hint: 'Progress, spinner, skeleton, toast',
    keywords: words(
      'progress spinners loaders skeletons toasts snackbar loading notifications messages errors alerts glassprogress glassspinner glassskeleton',
    ),
  },
  {
    id: 'install',
    label: 'Install',
    keywords: words('npm pnpm import setup tailwind browsers chrome edge safari firefox'),
  },
];

/**
 * Goes to a section of the page. Focus moves to its heading, so a screen reader says where it is
 * and the next Tab goes into the section, not back to the header.
 */
export function goToPlace(id: string): void {
  const section = document.getElementById(id);
  if (!section) return;
  section.scrollIntoView();
  history.replaceState(null, '', `#${id}`);
  const target = section.querySelector<HTMLElement>('h1, h2, h3') ?? section;
  // Focusable from script, but not a stop for Tab.
  if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
  target.focus({ preventScroll: true });
}
