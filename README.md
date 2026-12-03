# @sofyan/glass

Liquid Glass for the web: a translucent material (CSS), React components, and a native
`<dialog>` sheet that closes with a swipe down on phones.

- **CSS first.** Plain CSS in cascade layers. Works with Tailwind v4 (its utilities always
  win) and without Tailwind.
- **Accessible.** Fallbacks for no `backdrop-filter`, reduced transparency, more contrast
  and reduced motion. A tap outside the sheet is the single-tap alternative to the swipe
  (WCAG 2.5.1, 2.5.7); the close button stays for screen readers and keyboards.
- **Safari first.** No effect depends on Chromium-only features; refraction is an opt-in
  extra that only Chromium draws.

## Install

```sh
pnpm add @sofyan/glass
```

## CSS

With Tailwind v4, import it after Tailwind. This adds the material and the `lg-*` colours
(`bg-lg-paper`, `text-lg-ink-2`, `border-lg-line/10`, ...):

```css
@import 'tailwindcss';
@import '@sofyan/glass/tailwind.css';
```

Without Tailwind:

```css
@import '@sofyan/glass/glass.css';
```

Optional dark theme, after either of the above (see [Dark mode](#dark-mode)):

```css
@import '@sofyan/glass/dark.css';
```

### Classes

| Class                                                                                 | What                                       |
| ------------------------------------------------------------------------------------- | ------------------------------------------ |
| `glass`                                                                               | The base material                          |
| `glass-btn` (+ `glass-btn-sm`, `glass-btn-lg`, `glass-block`)                         | Button, 44px touch target                  |
| `glass-menu`, `glass-menu-item`, `glass-menu-separator`                               | Popover menus                              |
| `glass-sheet`, `glass-scrim`                                                          | A panel and backdrop you position yourself |
| `glass-dialog`                                                                        | The `<dialog>` sheet (use `<GlassSheet>`)  |
| `glass-input`, `glass-chip`                                                           | Text field, badge                          |
| `glass-dark`, `glass-clear`, `glass-tinted`, `glass-tinted-secondary`, `glass-danger` | Tones                                      |
| `glass-thin`, `glass-thick`, `glass-flat`                                             | Thickness                                  |
| `glass-sm`, `glass-lg`, `glass-xl`, `glass-pill`                                      | Shape                                      |
| `glass-interactive`, `glass-lift`, `glass-refract`                                    | Press/hover, float on hover, refraction    |
| `glass-canvas`                                                                        | Neutral page background                    |

### Theming

Every value is a custom property. Override any of them on `:root` (or on an element):

```css
:root {
  --lg-accent: #7c3aed; /* defaults to --color-primary, then iOS blue */
  --lg-blur: 20px;
  --lg-radius-sheet: 24px;
}
```

The accent colours (`--lg-accent`, `--lg-accent-strong`, `--lg-accent-2`,
`--lg-accent-2-strong`) and the sheet fill (`--lg-sheet-fill`) are resolved where they are
used, so they follow `--color-primary`, `--color-secondary` and the `--lg-c-*` neutrals
wherever those are set, not only on `:root`.

See the top of [`src/glass.css`](src/glass.css) for the full list.

#### Dark mode

Import `dark.css` after `glass.css` or `tailwind.css`, then add `class="dark"` or
`data-theme="dark"` to any element: `<html>` for the whole page, or a wrapper for one part
of it. It sets `color-scheme: dark`, retunes the neutrals, the light glass and the shadows,
and gives menus and sheets denser dark fills. Surfaces with a tone of their own
(`glass-dark`, `glass-clear`, `glass-tinted`, ...) keep it. The reduced transparency, more
contrast and no `backdrop-filter` fallbacks still apply.

```html
<html class="dark">
  …
</html>
```

To build your own dark theme instead, redefine the tokens under your selector. The
neutrals are RGB triplets:

```css
.dark {
  --lg-c-canvas: 11 11 12;
  --lg-c-paper: 28 28 30;
  --lg-c-ink: 245 245 247;
  --lg-c-line: 255 255 255;
}
```

## React

```tsx
import { Glass, GlassButton, GlassSheet } from '@sofyan/glass/react';

<Glass as="nav" tone="dark" shape="pill">…</Glass>

<GlassButton variant="primary" size="lg" block>Buy tickets</GlassButton>

<GlassSheet
  open={open}
  onClose={() => setOpen(false)}
  eyebrow="About event"
  title={event.title}
  closeLabel={t('close')}
>
  {description}
</GlassSheet>
```

### `GlassSheet`

A modal on a native `<dialog>`: the page goes inert, focus stays inside, Esc closes it and
focus returns to the opener. A tap outside closes it too.

- **Phones (< 640px):** a bottom sheet with a grabber. Pull it down to close: past a quarter
  of its height, or with a quick flick. Otherwise it settles back. The header always drags;
  the body drags only when scrolled to the top, so scrolling the text never closes it.
- After a swipe, `onClose` runs once the sheet has slid away. If `open` is still true a
  moment later (say you ask "discard changes?" first), the sheet slides back.
- On phones there is no visible ✕, like a native sheet: the grabber, a pull down or a tap
  outside closes it. The close button is still there for screen readers and shows when the
  keyboard focuses it.
- While a finger is on the sheet, the page behind stays still: the hook cancels the touch
  moves that have nothing to scroll (iOS Safari would pan the page otherwise). Mark a
  sideways scroller in the header or footer with `data-glass-no-drag`.
- **640px and up:** a centred card. No swipe.
- Opening focuses the dialog itself, so a screen reader starts at the title and no focus
  ring shows on the close button.
- `swipeToClose={false}` turns the gesture off. Add `data-glass-no-drag` to an element to
  stop a drag starting on it (e.g. a horizontal carousel).

To add the gesture to your own sheet, use the hook:

```tsx
useSwipeToClose(sheetRef, { enabled: open, scrollRef: bodyRef, onClose });
```

Pass `enabled: false` once the sheet is closed. After `onClose` the hook keeps the sheet
off-screen and clears its inline styles when `enabled` turns false; if that has not
happened a moment later, it slides the sheet back.

From release until the sheet has closed, the hook sets `data-closing` on it. Style the
`::backdrop` with it so the dim fades out before the dialog closes: iOS Safari can leave a
closed dialog's backdrop painted. `.glass-dialog` does this already; for your own dialog:

```css
dialog.my-sheet::backdrop {
  transition: background-color 180ms ease-out;
}
dialog.my-sheet[data-closing]::backdrop {
  background-color: transparent;
}
```

### Refraction (Chromium only)

Mount `<GlassFilter />` once near the root, then add `refract` (or `glass-refract`). Safari
and Firefox keep the plain blur.

## Develop

```sh
pnpm install
pnpm test        # vitest
pnpm typecheck
pnpm build       # dist/
```

Release: bump `version`, then `npm publish` (needs an npm token that can publish).

## License

MIT
