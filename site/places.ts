/**
 * The sections of the page, for the search. The keywords are the names of the components in a
 * section, and the other words people type for them.
 */
export const PLACES = [
  { id: 'bench', label: 'Lens bench', keywords: ['refraction', 'snell', 'chart', 'demo'] },
  {
    id: 'theme',
    label: 'Theme',
    keywords: [
      'accent',
      'colour',
      'color',
      'blur',
      'radius',
      'capsule',
      'css',
      'tokens',
      'customise',
      'customize',
    ],
  },
  {
    id: 'buttons',
    label: 'Buttons',
    keywords: ['variant', 'primary', 'danger', 'link', 'compact'],
  },
  { id: 'choices', label: 'Switch, checkbox, radio', keywords: ['toggle', 'tick', 'option'] },
  {
    id: 'overlays',
    label: 'Overlays',
    keywords: [
      'menu',
      'dropdown',
      'popover',
      'tooltip',
      'sheet',
      'dialog',
      'modal',
      'confirm',
      'alert',
    ],
  },
  {
    id: 'navigation',
    label: 'Tabs, tab bar, accordion',
    keywords: ['navigation', 'faq', 'disclosure'],
  },
  {
    id: 'fields',
    label: 'Fields',
    keywords: ['input', 'text', 'email', 'select', 'form', 'label', 'error', 'validation'],
  },
  { id: 'ranges', label: 'Segmented control and slider', keywords: ['range', 'picker'] },
  {
    id: 'status',
    label: 'Status',
    keywords: ['progress', 'spinner', 'skeleton', 'toast', 'loading', 'notification', 'message'],
  },
  {
    id: 'install',
    label: 'Install',
    keywords: ['npm', 'pnpm', 'import', 'setup', 'tailwind', 'browser', 'safari', 'firefox'],
  },
] as const;
