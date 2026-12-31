# @sofyan/glass

Liquid Glass for the web: a translucent material (CSS), React components, and a native
`<dialog>` sheet that closes with a swipe down on phones and tablets. A lens that bends the
page behind it, form controls, menus, popovers, toasts, dialogs, tabs and a command palette
come with it, so apps don't each keep their own.

Try every component, and tune the theme, in the [playground](#playground).

- **CSS first.** Plain CSS in cascade layers. Works with Tailwind v4 (its utilities always
  win) and without Tailwind. An unlayered build is there too, for apps whose own CSS is
  unlayered or that support browsers without cascade layers.
- **Accessible.** Fallbacks for no `backdrop-filter`, reduced transparency, more contrast
  and reduced motion. A tap outside the sheet is the single-tap alternative to the swipe
  (WCAG 2.5.1, 2.5.7); the close button stays for screen readers and keyboards. Hover
  styles apply only in `@media (hover: hover)`, as with Tailwind v4's `hover:`, so a tapped
  button does not keep its hover fill on a touch screen.
- **Safari first.** No effect depends on Chromium-only features; refraction is an opt-in
  extra that only Chromium draws.
- **Server Components.** `@sofyan/glass/react` is marked `'use client'`, so a Next.js server
  component can render it directly. `@sofyan/glass/core` is not, so `glassButtonClasses` from
  there runs on the server too.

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

The lens, the light and the controls (switch, checkbox, radio, segmented control, slider,
tooltip, popover, progress, spinner, skeleton, accordion, tab bar, command palette) have a
file of their own, so an app without them does not load it. Import it after `glass.css` or
`tailwind.css`:

```css
@import '@sofyan/glass/controls.css'; /* or controls.unlayered.css */
```

Unlayered, when your app's own CSS is unlayered, or when it must support browsers without
cascade layers (before Safari 15.4, Chrome 99, Firefox 97), which drop layered CSS
entirely. The dark theme is optional here too:

```css
@import '@sofyan/glass/glass.unlayered.css';
@import '@sofyan/glass/controls.unlayered.css'; /* optional */
@import '@sofyan/glass/dark.unlayered.css';
```

They hold the same rules in the same order, without the layers, so normal specificity and
source order decide: Tailwind utilities no longer win automatically. Load them before your
own CSS. One part is left out: the small reset (no native border, the page's font) that
`glass.css` gives buttons and fields on a page without Tailwind. There is no unlayered `tailwind.css`, since it
only makes sense with layered Tailwind; see [Using it in each kind of app](#using-it-in-each-kind-of-app) for the `lg-*`
colours.

The button only, when your app already has classes of its own named `.glass`, `.glass-thick`,
`.glass-bar` or `.glass-edge`, so it cannot import `glass.css`:

```css
@import 'tailwindcss';
@import '@sofyan/glass/buttons.css'; /* instead of tailwind.css or glass.css */
@import '@sofyan/glass/dark.css'; /* optional */
```

`buttons.css` is built from `glass.css`: the tokens and every button rule (`glass-btn`, its
sizes, densities and variants, `glass-block`, `glass-pill`), in the same cascade layers, and
nothing else. Every rule needs the class `glass-btn`, so it styles no other element; the
variants are scoped with `:where(.glass-btn)`, so they are as specific as in `glass.css`.
It works without Tailwind too. `glass.css` already holds all of it, and `tailwind.css`
imports `glass.css`: **import `buttons.css` or one of those, never both**, or the second copy
changes which rules win. There is no unlayered `buttons.css`, and no `lg-*` Tailwind colours
come with it (copy the `@theme` block from
[Using it in each kind of app](#using-it-in-each-kind-of-app) if you want them).

### Classes

| Class                                                                                                  | What                                       |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------ |
| `glass`                                                                                                | The base material                          |
| `glass-btn` (+ `glass-btn-sm`, `glass-btn-lg`, `glass-btn-compact`, `glass-btn-reach`, `glass-block`)  | Button, 44px touch target (32px compact)   |
| `glass-outline`, `glass-outline-danger`, `glass-outline-danger-hover`, `glass-soft`, `glass-link`      | Flat button tones                          |
| `glass-ghost` (+ `-accent`, `-danger`, `-success`, `-inverse`), `glass-dashed`, `glass-inverse`        | Flat button tones                          |
| `glass-menu`, `glass-menu-item`, `glass-menu-separator`                                                | Popover menus                              |
| `glass-menu-floating`, `glass-menu-label`, `glass-menu-item-danger`                                    | The dropdown menu (use `<GlassMenu>`)      |
| `glass-sheet`, `glass-scrim`                                                                           | A panel and backdrop you position yourself |
| `glass-dialog`                                                                                         | The `<dialog>` sheet (use `<GlassSheet>`)  |
| `glass-confirm`                                                                                        | The confirm dialog (use `<GlassConfirm>`)  |
| `glass-toasts`, `glass-toast` (+ `-success`, `-danger`, `-spinner`, `-dismiss`)                        | Toasts (use `<GlassToasts>`)               |
| `glass-tabs` (+ `-line`, `-fill`), `glass-tab`, `glass-tab-panel`                                      | Tabs (use `<GlassTabs>`)                   |
| `glass-input`, `glass-chip`                                                                            | Text field, badge                          |
| `glass-field` (+ `-label`, `-hint`, `-error`), `glass-select`                                          | Labelled fields (use `<GlassInput>`, ...)  |
| `glass-dark`, `glass-clear`, `glass-tinted`, `glass-tinted-secondary`, `glass-danger`, `glass-success` | Tones                                      |
| `glass-thin`, `glass-thick`, `glass-flat`                                                              | Thickness                                  |
| `glass-sm`, `glass-lg`, `glass-xl`, `glass-pill`                                                       | Shape                                      |
| `glass-interactive`, `glass-lift`, `glass-refract`                                                     | Press/hover, float on hover, refraction    |
| `glass-canvas`                                                                                         | Neutral page background                    |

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
`--lg-accent-2-strong`, `--lg-accent-text`) and the sheet fill (`--lg-sheet-fill`) are
resolved where they are used, so they follow `--color-primary`, `--color-secondary` and the
`--lg-c-*` neutrals wherever those are set, not only on `:root`.

The soft button (`glass-soft`, the `soft` variant of `<GlassButton>`) writes its text in
`--lg-accent-text`. It is optional: by default it is the
accent mixed 70% into the ink, which keeps 4.5:1 or more on the soft fill for the default
blue and for violets such as `#6e56cf`, in light and dark (WCAG 1.4.3). With a light accent
(orange, yellow), set `--lg-accent-text` to a darker shade.

The solid danger and success tones (`glass-danger`, `glass-success`, the `danger` and
`success` variants of `<GlassButton>`, and error and success toasts) fill with
`--lg-danger-fill` and `--lg-success-fill`, and with `--lg-danger-fill-strong` and
`--lg-success-fill-strong` on hover. Each keeps white text at 4.5:1 or more (WCAG 1.4.3);
keep that if you change them.

`--lg-btn-weight` sets the font weight of buttons (default 600), say 500 for a dashboard.

`--lg-ring` sets the colour of the focus ring on buttons, controls and interactive surfaces.
Unset, the ring is the accent itself, 3.6:1 on white for the default blue; set it to another
colour when your accent is under 3:1 on your surfaces (WCAG 1.4.11).

With no accent set, the solid accent fill (`glass-tinted`, `variant="primary"`) is `#0071e3`, so
its white text has 4.7:1; on the `#0a84ff` of the other accents it would have only 3.6:1. An
accent of your own fills as it is, so give it 4.5:1 against white.

`--lg-btn-radius` sets the radius of buttons at every size and density. Unset, a button keeps
`--lg-radius-sm` (10px), and a compact one 0.625rem (0.5rem with `size="sm"`). Set it to
`9999px` for capsules everywhere; `glass-pill` (the `pill` option) still rounds one button
fully either way.

The flat buttons read a few more tokens, each with a default that follows the theme:

| Token               | Default                                | Used for                             |
| ------------------- | -------------------------------------- | ------------------------------------ |
| `--lg-ink-soft`     | `rgb(var(--lg-c-ink) / 0.7)`           | Text of `ghost` and `dashed` at rest |
| `--lg-hover-fill`   | `rgb(var(--lg-c-line) / 0.06)`         | Hover fill of `ghost`                |
| `--lg-dash`         | `rgb(var(--lg-c-line) / 0.3)`          | Border of `dashed`                   |
| `--lg-inverse-text` | `--lg-accent` mixed 70% into `#1d1d1f` | Text of `inverse` (always on white)  |
| `--lg-success-text` | `#1a7f37` (`#30d158` in `dark.css`)    | Text of `ghost-success`              |

`--lg-success-text`, like `--lg-danger-text`, keeps 4.5:1 or more on the paper and on the
ghost's hover fill (WCAG 1.4.3); keep that if you change it.

See the top of [`src/glass.css`](src/glass.css) for the full list.

#### Dark mode

Import `dark.css` after `glass.css` or `tailwind.css` (or `dark.unlayered.css` after
`glass.unlayered.css`), then add `class="dark"` or `data-theme="dark"` to any element:
`<html>` for the whole page, or a wrapper for one part of it. It sets `color-scheme: dark`,
retunes the neutrals, the light glass and the shadows, and gives menus and sheets denser
dark fills. Surfaces with a tone of their own (`glass-dark`, `glass-clear`, `glass-tinted`,
...) keep it. The reduced transparency, more contrast and no `backdrop-filter` fallbacks
still apply.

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

### `GlassButton`

A `<button>` that takes every prop of its element, plus:

- `variant`: one of the variants below; `glass` is the default.
- `size`: `sm`, `md` (the default) or `lg`.
- `density`: `comfortable` (the default) or `compact`; see [Dense UIs](#dense-uis).
- `touchTarget`: `grow` (the default) or `reach`, how a compact button meets the 44px touch
  target on a touch screen; see [Dense UIs](#dense-uis).
- `block`: stretch to the container width.
- `pill`: fully rounded ends (`glass-pill`), at every size.
- `type` defaults to `"button"`, so it never submits a form by accident.

| `variant`              | Class                        | Look                                                                                     |
| ---------------------- | ---------------------------- | ---------------------------------------------------------------------------------------- |
| `glass`                | (none)                       | The light glass                                                                          |
| `dark`, `clear`        | `glass-dark`, `glass-clear`  | Dark glass, clear glass (over media)                                                     |
| `primary`, `secondary` | `glass-tinted`, `-secondary` | Solid accent fill, white text                                                            |
| `danger`, `success`    | `glass-danger`, `-success`   | Solid danger or success fill, white text                                                 |
| `outline`              | `glass-outline`              | The paper fill, ink text and a hairline edge                                             |
| `danger-outline`       | `glass-outline-danger`       | The same in the danger colour, for a destructive action that is not the default one      |
| `outline-danger-hover` | `glass-outline-danger-hover` | An outline at rest that turns into the danger outline on hover, in a row of neutral ones |
| `soft`                 | `glass-soft`                 | The accent mixed into the paper, accent text, no edge; secondary emphasis                |
| `ghost`                | `glass-ghost`                | No fill and no edge, soft ink text; a light grey fill and full ink on hover              |
| `ghost-accent`         | `glass-ghost-accent`         | A ghost with the soft button's accent text, and an accent tint on hover                  |
| `ghost-danger`         | `glass-ghost-danger`         | A ghost in the danger text colour                                                        |
| `ghost-success`        | `glass-ghost-success`        | A ghost in the success text colour                                                       |
| `ghost-inverse`        | `glass-ghost-inverse`        | A ghost with white text, for a dark stage, a photo or an accent ground                   |
| `dashed`               | `glass-dashed`               | No fill and a dashed border, for an empty slot or an "add" action; accent on hover       |
| `inverse`              | `glass-inverse`              | White fill with accent text, for a dark stage or an accent ground                        |
| `link`                 | `glass-link`                 | Reads as a link, acts as a button: accent text, no inline padding, underline on hover    |

From `outline` down, the variants are flat: no blur, sheen, shadow or specular rim. They
follow the dark theme, except `ghost-inverse` and `inverse`, which are made for a dark or
coloured ground in both themes. Every default text colour keeps 4.5:1 or more (WCAG 1.4.3) on
the paper and on its hover fill. The ghosts, `dashed` and `link` are clear, so their text sits
on whatever is behind them: keep that ground close to the paper. On the light canvas
(`glass-canvas`), `ghost-danger` and `ghost-success` drop to 4.3:1 and 4.2:1 on hover, so put
them on the paper there. `ghost-inverse` is white text, so its ground must be dark enough for
4.5:1 (the default accent `#0a84ff` is not: 3.6:1). See [Theming](#theming) for the tokens
they read.

On a button, the solid variants (`primary`, `secondary`, `danger`, `success`) draw no
backdrop blur either: their fills are opaque, so it would only cost paint time.

For capsule buttons everywhere, set `--lg-btn-radius: 9999px` (see [Theming](#theming)). For
the button without the rest of the CSS, import `buttons.css` (see [CSS](#css)).

#### Dense UIs

`density="compact"` (`glass-btn-compact`) is for dense desktop UIs such as tables: 32px tall,
28px with `size="sm"` and 40px with `size="lg"`, with less padding and smaller text. WCAG 2.2
asks for targets of at least 24×24 CSS px (SC 2.5.8 Target Size (Minimum), AA), which compact
meets; the default 44px meets SC 2.5.5 Target Size (Enhanced), AAA. For a lighter weight, set
`--lg-btn-weight` (see [Theming](#theming)).

On a touch screen (`pointer: coarse`), compact buttons of every size are 44px tall, so they
meet SC 2.5.5 too. Only the height changes: the padding and text stay compact. This is new in
0.10.0, so compact buttons on touch screens are taller than before.

```tsx
<GlassButton variant="outline" size="sm" density="compact">
  Edit
</GlassButton>
```

To keep a dense row its height on a phone too, add `touchTarget="reach"`
(`glass-btn-reach`). The button then keeps its compact height on a touch screen, and an
invisible `::after` makes the area that takes the press 44px tall, centred on the button.
SC 2.5.8 and SC 2.5.5 measure that area, not the painted box. Only with a coarse pointer: a
mouse gets the plain button. On a comfortable button it changes nothing, since that one is
44px already. The hit area reaches up to 8px above and below the button (6px for the
default size), so leave that much room to the rows above and below, and do not clip the
button with `overflow: hidden`.

```tsx
<GlassButton variant="ghost" size="sm" density="compact" touchTarget="reach">
  Reply
</GlassButton>
```

#### `glassButtonClasses`

The same class list for an element that cannot be a `<GlassButton>`, such as a router link
or the `<label>` of a file input. `<GlassButton>` uses it too, so the two always match.

```tsx
import { Link } from 'react-router';
import { glassButtonClasses } from '@sofyan/glass/react';

<Link to="/invoices/new" className={glassButtonClasses({ variant: 'primary', density: 'compact' })}>
  New invoice
</Link>;
```

It is also exported, with its types, from `@sofyan/glass/core`, which imports no framework:
use that entry in a Vue or plain-DOM app, or in a React app that needs only the classes, so
the components stay out of the bundle.

### `GlassSheet`

A modal on a native `<dialog>`: the page goes inert, focus stays inside, Esc closes it and
focus returns to the opener. A tap outside closes it too, except in the first moment after it
opens, so a double click on the button that opens it does not close it again.

- **Phones, and touch tablets up to 1024px wide (sheet mode):** a bottom sheet with a
  grabber, docked to the bottom of the screen. It is edge to edge on a phone, and at most
  640px wide (`--lg-sheet-max-width`) and centred on a tablet. Pull it down to close: past a
  quarter of its height, or with a quick flick. Otherwise it settles back. The header always
  drags; the body, and any scrolling list inside it, drags only when scrolled to the top, so
  scrolling never closes it. The scrolling areas under the finger are found by themselves.
- After a swipe, `onClose` runs once the sheet has slid away. If `open` is still true a
  moment later (say you ask "discard changes?" first), the sheet slides back.
- In sheet mode there is no visible ✕, like a native sheet: the grabber, a pull down or a
  tap outside closes it. The close button is still there for screen readers and shows when
  the keyboard focuses it.
- While a finger is on the sheet, the page behind stays still: the hook cancels the touch
  moves that have nothing to scroll (iOS Safari would pan the page otherwise). Mark a
  sideways scroller outside a scrolling area (in the header or footer, say) with
  `data-glass-no-drag`.
- **Everywhere else** (1024px and wider, or 640px and wider with a mouse or trackpad): a
  centred card. No swipe.
- Opening focuses the dialog itself, so a screen reader starts at the title and no focus
  ring shows on the close button.
- `swipeToClose={false}` turns the gesture off. Add `data-glass-no-drag` to an element to
  stop a drag starting on it (e.g. a horizontal carousel).

### Sheet mode

Sheet mode is one media query, exported as `GLASS_SHEET_MEDIA` from `@sofyan/glass/react`
(and from `@sofyan/glass/core`):

```text
(max-width: 639.98px), (pointer: coarse) and (max-width: 1023.98px)
```

`(pointer: coarse)` means the main pointer is a finger, so a narrow desktop window, or a
touch laptop used with its trackpad, keeps the centred card. Use the constant to match the
same breakpoint in JS (in the browser, e.g. in an effect):

```ts
import { GLASS_SHEET_MEDIA } from '@sofyan/glass/react';

const sheetMode = window.matchMedia(GLASS_SHEET_MEDIA).matches;
```

With Tailwind v4, `tailwind.css` adds an `lg-sheet:` variant for the same query, for sheets
of your own (`lg-sheet:rounded-b-none`, `lg-sheet:mt-auto`, ...). If you don't import
`tailwind.css` (say, with the unlayered build), add the variant yourself. Use the block
form: the one-line `@custom-variant lg-sheet (@media …);` splits the comma list into
separate rules, and the tablet half comes out broken.

```css
@custom-variant lg-sheet {
  @media (max-width: 639.98px), (pointer: coarse) and (max-width: 1023.98px) {
    @slot;
  }
}
```

### Use it on your own sheet

`useSwipeToClose` gives any sheet the same gesture. All it needs is a ref on the panel
that moves:

```tsx
import { useRef, type ReactNode } from 'react';
import { useSwipeToClose } from '@sofyan/glass/react';

type SheetProps = { open: boolean; onClose: () => void; children: ReactNode };

function Sheet({ open, onClose, children }: SheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  useSwipeToClose(panelRef, { enabled: open, onClose });

  if (!open) return null;
  return (
    <div className="my-backdrop">
      <div ref={panelRef} className="my-panel">
        {children}
      </div>
    </div>
  );
}
```

There is no need to say which part scrolls, however deep it sits. At each press the hook
looks at the elements from the finger up to the panel (the panel too): one with
`overflow-y` auto or scroll and more content than fits is a scrolling area, and while any
of them is scrolled down, a pull scrolls it instead of moving the sheet. `scrollRef` is
optional, for a scroller it cannot see that way (say, `overflow-y: hidden` scrolled by a
script). The gesture applies in [sheet mode](#sheet-mode) (`GLASS_SHEET_MEDIA`); pass
`media` to change that.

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

When the backdrop is a parent element instead, select it with `:has()`:
`.my-backdrop:has(> [data-closing]) { background-color: transparent; }`.

### Without React

The same gesture for Vue, Svelte or plain DOM: `attachSwipeToClose` from
`@sofyan/glass/core`, which imports no framework (`useSwipeToClose` is a thin wrapper over
it). It attaches the gesture to an element and returns a function that detaches it.

```ts
const detach = attachSwipeToClose(sheet, { onClose, scroller, media });
```

Attach when the sheet opens; detach once it has closed, however it closed. After `onClose`
the sheet stays off-screen until you detach it; if you have not a moment later
(`REOPEN_AFTER_MS`), it slides back, so you can keep it open to ask "discard changes?".
Detaching clears the inline styles a moment later (`SLIDE_AWAY_MS`), never in the frame the
dialog closes. The options are the hook's: `scroller` is a function, called at each press,
in place of `scrollRef`, and `media` defaults to `GLASS_SHEET_MEDIA`. `shouldClose`,
`GLASS_SHEET_MEDIA`, `SETTLE_MS`, `SLIDE_AWAY_MS` and `REOPEN_AFTER_MS` come from there too.

On a plain `<dialog>`:

```html
<dialog id="filters" class="glass-dialog" aria-labelledby="filters-title">
  <div class="glass-dialog-grabber" aria-hidden="true"></div>
  <header class="glass-dialog-header">
    <h2 id="filters-title" class="glass-dialog-title">Filters</h2>
  </header>
  <div class="glass-dialog-body">…</div>
</dialog>
```

```ts
import { attachSwipeToClose } from '@sofyan/glass/core';

const sheet = document.querySelector<HTMLDialogElement>('#filters')!;
let detach: (() => void) | undefined;

function openFilters() {
  sheet.showModal();
  detach = attachSwipeToClose(sheet, { onClose: () => sheet.close() });
}

// Every way it closes: the swipe, Esc, a close button.
sheet.addEventListener('close', () => {
  detach?.();
  detach = undefined;
});
```

In Vue 3, with `<dialog ref="sheet" class="glass-dialog" @close="open = false">`, `open` a
`ref(false)` and `let detach: (() => void) | undefined`, watch `open`:

```ts
watch(open, (isOpen) => {
  if (isOpen) sheet.value!.showModal();
  else sheet.value!.close();
  detach?.();
  detach = isOpen
    ? attachSwipeToClose(sheet.value!, { onClose: () => (open.value = false) })
    : undefined;
});
onBeforeUnmount(() => detach?.());
```

While it works, the function sets two attributes on the sheet:

- `data-dragging`: a finger or the mouse is dragging the sheet. It follows via an inline
  `transform`.
- `data-closing`: from the release of a pull that closes the sheet until it is detached and
  tidied up, or slides back. Fade the backdrop out with it.

`.glass-dialog` styles both already. A sheet with styles of its own needs:

```css
/* The dim is gone before the dialog closes: iOS Safari can leave a closed dialog's backdrop
   painted. */
dialog.my-sheet::backdrop {
  transition: background-color 180ms ease-out;
}
dialog.my-sheet[data-closing]::backdrop {
  background-color: transparent;
}
/* Follow the finger exactly, and select no text on the way. */
dialog.my-sheet[data-dragging] {
  transition: none;
  user-select: none;
}
```

- The function writes `transform`, `transition` and `animation` inline, and clears them
  when it is done. So don't place the sheet with a `transform` of its own (use margins or
  `inset`), and don't mark those three `!important`.
- An open animation needs nothing: the function switches it off (`animation: none`) from
  the start of a drag until the sheet is detached, so it neither fights the finger nor plays
  again on release.
- Leave `touch-action` at its default on the sheet and on anything that scrolls in it. The
  function keeps the page behind still by itself (it cancels the touch moves that have
  nothing to scroll), and `touch-action: none` on a scrolling area stops it scrolling under
  a finger. `.glass-dialog` sets none; only its grabber, which has nothing to scroll, has
  `touch-action: none`.

### Lens and light

`<GlassLens>` is a piece of clear glass whose edge bends the page behind it. The filter is
computed for the element's own size and corners by Snell's law, and again when its size changes.

```tsx
import { GlassLens, GlassLight } from '@sofyan/glass/react';

<GlassLight />; // once, near the root: lights up every `lit` surface near the pointer

<GlassLens lit shape="pill" bezel={22} depth={26} ior={1.5}>
  0.5×
</GlassLens>;
```

- `bezel` is the width of the curved edge and `depth` the height of the glass, both in px;
  `ior` is the refractive index (1 is air, 1.5 window glass).
- The filter holds its map as a `data:` image: with a Content Security Policy, allow `data:` in
  `img-src`.
- **Only Chromium refracts**, and only on https or localhost. Everywhere else the lens is clear,
  lightly blurred glass: a design must hold without the bend.
- Use it for a few small surfaces over rich content (a photo, a map, a video). What is under it
  stays visible, so check the contrast of any text on it. With reduced transparency it turns
  into the plain, near-opaque glass.
- `lit` is an option of `<Glass>` too. The light follows a mouse only, and never with reduced
  motion.
- `useGlassLens(ref, options, corners)` does the same for an element of your own with the class
  `glass-lens`. Pass another `corners` string when its radius changes and its size does not. Without React: `attachGlassLens(element, options)` and `attachGlassLight()` from
  `@sofyan/glass/core`; each returns a function that undoes it.

### Switch, checkbox, radio, slider

Native inputs that draw themselves: they take the props of an `<input>`, work controlled or
not, submit with a form, and work as plain HTML with the classes `glass-switch`,
`glass-checkbox` and `glass-radio`. The whole row is the 44px target.

```tsx
<GlassSwitch label="Door sales" hint="Sell at the entrance" position="end" defaultChecked />
<GlassCheckbox label="I agree" checked={ok} onChange={…} error={…} indeterminate={some} />

<GlassRadioGroup label="Seating" value={seat} onChange={setSeat} orientation="horizontal">
  <GlassRadio value="stalls" label="Stalls" />
  <GlassRadio value="balcony" label="Balcony" hint="Stairs only" />
</GlassRadioGroup>

<GlassSlider label="Price" min={10} max={90} step={5} defaultValue={45}
  showValue formatValue={(n) => `€${n}`} />
```

A switch takes effect at once; for a choice that is sent later with a form, use a checkbox.
`formatValue` is what the slider shows and what a screen reader says.

### `GlassSegmented`

Two to five short options with a thumb that slides to the chosen one. It sets a value; to
switch between panels, use [`GlassTabs`](#glasstabs).

```tsx
<GlassSegmented
  label="Range"
  options={[
    { value: 'day', label: 'Day' },
    { value: 'week', label: 'Week', icon: <WeekIcon /> },
  ]}
  value={range}
  onChange={setRange} // typed: 'day' | 'week'
  fill // as wide as the container; `iconOnly` keeps the labels for screen readers
/>
```

### `GlassTooltip` and `GlassPopover`

```tsx
<GlassTooltip content="Copy the link">
  <GlassButton aria-label="Copy"><CopyIcon /></GlassButton>
</GlassTooltip>

const filter = useGlassPopover();
<GlassButton {...filter.trigger}>Filter</GlassButton>
<GlassPopover {...filter.popover} align="start">
  … <GlassButton onClick={filter.close}>Show</GlassButton>
</GlassPopover>
```

- The tooltip takes one focusable element. It shows on hover and at once on keyboard focus,
  hides on Esc, and holds while the pointer is on it (WCAG 1.4.13). A touch screen never shows
  it, so put nothing in it that people need. It describes the element and does not name it: an
  icon button still needs its `aria-label`.
- The popover is a non-modal dialog. Focus moves in and returns to the trigger; Esc, a press
  outside, or Tab past its end closes it. The second click of a double click is ignored just
  after it opens, so a double click on the button that opens it does not close it again, and
  focus stays in it. It follows its trigger while the page scrolls.
- Both render into `<body>`, or into the open `<dialog>` around them: put the theme class on
  `<html>`.

### `GlassCommand`

A command palette: a modal `<dialog>` with a combobox and its list.

```tsx
const [open, setOpen] = useState(false);
useGlassCommandKey(() => setOpen((was) => !was)); // Cmd+K or Ctrl+K

<GlassCommand
  open={open}
  onClose={() => setOpen(false)}
  placeholder="Find a page or an action"
  items={[
    { id: 'new', label: 'New ticket', group: 'Tickets', shortcut: '⌘N', onSelect: create },
    { id: 'dark', label: 'Dark theme', group: 'View', keywords: ['night'], onSelect: goDark },
  ]}
/>;
```

The search ignores case and accents, and takes the letters of a label in order ("ntk" finds
"New ticket"). The palette closes before `onSelect` runs, so a command can open a dialog.
A press outside in the first moment after it opens is ignored, so a double click on the
button that opens it does not close it again.
Translate `label`, `emptyLabel`, `countLabel` and `closeLabel`.

### Progress, spinner, skeleton

```tsx
<GlassProgress label="Uploading" value={40} showValue />  {/* no value: it only says "busy" */}
<GlassSpinner label="Loading seats" />  {/* no label: decoration only */}
<GlassSkeleton lines={3} />
```

### `GlassAccordion` and `GlassTabBar`

```tsx
<GlassAccordion type="single" className="glass">
  <GlassAccordionItem title="Can I bring a bag?">…</GlassAccordionItem>
</GlassAccordion>

<GlassTabBar label="Main" floating>
  <GlassTabBarItem as={Link} to="/" label="Home" icon={<HomeIcon />} active />
  <GlassTabBarItem as={Link} to="/alerts" label="Alerts" icon={<BellIcon />}
    badge={3} badgeLabel="3 unread" />
</GlassTabBar>
```

The accordion is native `<details>`, so find-in-page opens the item that holds the match;
`single` uses their shared `name` (Chrome 120, Safari 17.2, Firefox 130; before that, several
can stay open). The tab bar is the main navigation of an app, not a set of tabs: `floating` pins
it to the bottom of the screen, so leave about 88px free under the page.

### Toasts

Mount `<GlassToasts />` once near the root, then call `toast()` from anywhere:

```tsx
import { GlassToasts, toast } from '@sofyan/glass/react';

<GlassToasts dismissLabel={t('dismiss')} />; // position="bottom" to stack them at the bottom

toast('Link copied');
toast.success('Profile saved');
const id = toast.error('Upload failed'); // same as toast('Upload failed', { tone: 'danger' })
toast.dismiss(id); // or toast.dismiss() for all of them; dismissToast() does the same
```

Work in progress: show a loading toast, then replace it with the outcome by giving both the
same `id`:

```tsx
toast.loading('Uploading…', { id: 'upload' });
try {
  await upload(file);
  toast.success('Uploaded', { id: 'upload' });
} catch {
  toast.error('Upload failed', { id: 'upload' });
}
```

- Three tones. `neutral` (the default) and `success` (green) toasts are read politely
  (`role="status"`) and leave after 5 seconds (`duration` in ms; `Infinity` or `0` keeps
  one, with a dismiss button). The clock stops while the pointer is on the toast or focus
  is inside it.
- `danger` toasts (`toast.error`) are read at once (`role="alert"`) and stay until
  dismissed, whatever their `duration`: alerts that vanish by themselves are easy to miss
  (the ARIA Authoring Practices advise against them).
- If your product still wants errors to leave by themselves, opt in with
  `<GlassToasts dangerDuration={8000} />` (`Infinity` or `0` is the same as leaving it out).
  A danger toast then leaves after that long, and never before 5 seconds. A `duration` on
  the toast itself wins, so `toast.error(message, { duration: Infinity })` keeps an error
  nobody may miss. Check the `toast.error` calls you already have: a `duration` on them was
  ignored until now and starts to count when you opt in.
  - This departs from the APG alert pattern, and an error that is shown nowhere else and
    cannot be got again can fail WCAG 2.2.1 (Timing Adjustable). Use it for errors the page
    also shows (a field error, a banner) or that come back when the person tries again, and
    give every other error `duration: Infinity`.
  - What softens it: the toast keeps its dismiss button, its clock stops while the pointer
    is on it or focus is inside it, and a touch on it keeps it until dismissed. The hover and
    focus pause helps mouse and keyboard users only.
- No toast's clock runs while the page is hidden or its window is not in front (another tab,
  another app). Back on the page, each toast gets its whole time again.
- `toast.loading` (or `busy: true`) shows a spinner before the message, is read politely,
  and stays, with a dismiss button, until it is replaced or dismissed. Give it a `duration`
  to let it leave by itself.
- `id` replaces the toast showing with that id, in its place in the stack, or shows a new
  one. The replacement is read again, its clock starts over, and it moves to the alert
  region if it becomes an error. Use a string id of your own, or the id `toast()` returned:
  the ids `toast()` makes up are numbers, so a string never clashes with them.
- `toast.success`, `toast.error` and `toast.loading` take the same options as `toast()`;
  the tone or spinner in their name wins over a `tone` or `busy` passed with them.
- Both live regions are in the page from the start, so a screen reader is already listening
  when a toast arrives. Toasts never take focus.
- At most three show at once; a fourth pushes out the oldest one that is not an error, so
  news never pushes out an error. The stack clears the notch and the home indicator, and
  lets taps through to the page around the toasts.

### `GlassConfirm`

A question that has to be answered, on a native `<dialog>` with `role="alertdialog"`. Esc
cancels; a tap outside does nothing. Focus starts on the confirm button, or on Cancel when
`tone="danger"`, so a stray Enter never deletes anything. Both buttons ignore the second
click of a double click just after the dialog opens, so a double click on the button that
opens it does not answer it. `tone="success"` gives the confirm button the green success
look for a positive outcome (publish, approve), with focus on it as for the default
`neutral`. Put `autoFocus` on an element in `children` to start there instead. Focus
returns to the opener on close.

```tsx
import { GlassConfirm, useGlassConfirm } from '@sofyan/glass/react';

<GlassConfirm
  open={open}
  onConfirm={deleteChat}
  onCancel={() => setOpen(false)}
  title="Delete this chat?"
  message="It is deleted for you only."
  confirmLabel={t('delete')}
  cancelLabel={t('cancel')}
  tone="danger"
/>;

// Or await the answer, and render `dialog` once:
function LeaveButton() {
  const { confirm, dialog } = useGlassConfirm();
  const leave = async () => {
    if (await confirm({ title: 'Leave the group?', tone: 'danger', confirmLabel: 'Leave' })) {
      leaveGroup();
    }
  };
  return (
    <>
      <GlassButton onClick={leave}>Leave</GlassButton>
      {dialog}
    </>
  );
}
```

`children` (or `details` in `confirm()`) shows between the message and the buttons, for a
list of what goes or an input; `confirmDisabled` holds the confirm button until it is
filled in. The promise resolves once: `true` on confirm, `false` on cancel, when another
`confirm()` replaces it, or when the component unmounts.

### `GlassTabs`

```tsx
import { GlassTabs, GlassTabList, GlassTab, GlassTabPanel } from '@sofyan/glass/react';

<GlassTabs value={tab} onChange={setTab} label="Sections">
  <GlassTabList>
    <GlassTab value="chats">Chats</GlassTab>
    <GlassTab value="calls">Calls</GlassTab>
    <GlassTab value="files" disabled>
      Files
    </GlassTab>
  </GlassTabList>
  <GlassTabPanel value="chats">…</GlassTabPanel>
  <GlassTabPanel value="calls">…</GlassTabPanel>
  <GlassTabPanel value="files">…</GlassTabPanel>
</GlassTabs>;
```

The arrow keys move between tabs and select the one they land on (Left and Right swap in
right-to-left layouts; `orientation="vertical"` uses Up and Down). They wrap at the ends and
skip disabled tabs; Home and End go to the first and last. Only the selected tab is in the
Tab order. Hidden panels stay mounted, so they keep their state. The list is a glass pill
that scrolls sideways when the tabs don't fit, and is marked `data-glass-no-drag`, so inside
a sheet a swipe along it never pulls the sheet. `<GlassTabs>` renders only its children, so
the layout around the list and panels is yours.

- `activation="manual"` on `<GlassTabs>`: the arrow keys, Home and End only move focus, and
  Enter or Space selects. Use it when a panel takes time to show (it loads, say); otherwise
  keep the default `automatic`, as the APG recommends.
- `variant="line"` on `<GlassTabList>`: no glass track, only a hairline under the tabs, and
  the selected tab is underlined (along the inline-start edge when vertical). The default is
  `pill`.
- `fill` on `<GlassTabList>`: the list is as wide as its container and the tabs share it
  equally; a label too long for its share ends in an ellipsis. Each tab is then a block, not
  a flex box, so space an icon from its label yourself.

```tsx
<GlassTabs value={tab} onChange={setTab} label="Sections" activation="manual">
  <GlassTabList variant="line" fill>
    …
  </GlassTabList>
</GlassTabs>
```

### Menu

A dropdown menu (the APG menu button). `useGlassMenu` holds the state and wires the trigger;
spread `trigger` on any button and `menu` on `<GlassMenu>`:

```tsx
import {
  GlassButton,
  GlassMenu,
  GlassMenuItem,
  GlassMenuRadioItem,
  GlassMenuSeparator,
  GlassMenuLabel,
  useGlassMenu,
} from '@sofyan/glass/react';

function ChatActions() {
  const m = useGlassMenu();
  return (
    <>
      <GlassButton {...m.trigger}>Options</GlassButton>
      <GlassMenu {...m.menu} align="end">
        <GlassMenuItem icon={<CopyIcon />} onSelect={copyLink}>
          Copy link
        </GlassMenuItem>
        <GlassMenuItem disabled>Pin</GlassMenuItem>
        <GlassMenuSeparator />
        <GlassMenuLabel>Sort by</GlassMenuLabel>
        <GlassMenuRadioItem checked={sort === 'name'} onSelect={() => setSort('name')}>
          Name
        </GlassMenuRadioItem>
        <GlassMenuRadioItem checked={sort === 'date'} onSelect={() => setSort('date')}>
          Date
        </GlassMenuRadioItem>
        <GlassMenuSeparator />
        <GlassMenuItem tone="danger" onSelect={deleteChat}>
          Delete chat
        </GlassMenuItem>
      </GlassMenu>
    </>
  );
}
```

- **Keys:** on the trigger, Enter, Space and Down open the menu on the first item, Up on the
  last. In the menu, Up and Down move (wrapping), Home and End go to the ends, and a letter
  goes to the next item that starts with it. Enter chooses and closes; Space on a radio or
  checkbox item (`GlassMenuCheckboxItem`) checks it and keeps the menu open. Esc closes and
  focus returns to the trigger; Tab closes and moves on from the trigger.
- A click toggles the menu and focuses the first item, so the keys work at once. The second
  click of a double click is ignored just after the menu opens, so a double click on the
  button that opens it does not close it again, and focus stays in it. Choosing an item runs
  `onSelect`, closes the menu and returns focus to the trigger (`keepOpen` keeps it open). A
  press outside, a scroll outside the menu or a change of window width closes it.
- Disabled items stay focusable and are read, but cannot be chosen (APG).
- The menu is rendered into `<body>` after mount, so no `overflow: hidden` parent clips it,
  and placed by script: below the trigger, or above when there is more room there, inside
  the visible viewport (the iOS keyboard and pinch zoom included). A long menu scrolls inside.
  `align="end"` lines up its end edge with the trigger's; both follow right-to-left layouts.
  It sits above the page and the toasts (`--lg-z-menu`, default 10000). Inside an open
  `<dialog>` it renders into the dialog, which a modal keeps above everything else.
- Since it renders in `<body>`, a theme class on a wrapper (`class="dark"` on a `<div>`) does
  not reach it: put the theme on `<html>`.
- Items are 44px tall on touch screens. Every label is yours to translate: the trigger names
  the menu, or pass `label` when nothing does.
- There are no submenus.

`<GlassMenu>` works without the hook too: pass `open`, `onClose` and an `anchor` ref to your
trigger, whose own click should toggle the menu (a press on the anchor is left to it).

### Fields

`GlassInput`, `GlassTextarea` and `GlassSelect` take every prop of their element, plus:

```tsx
import { GlassInput, GlassSelect } from '@sofyan/glass/react';

<GlassInput
  label="Email"
  type="email"
  required
  hint="We never share it."
  error={errors.email} // set it once there is an error
/>;

<GlassSelect label="Language" value={lang} onChange={(e) => setLang(e.target.value)}>
  <option value="id">Bahasa Indonesia</option>
  <option value="en">English</option>
</GlassSelect>;
```

- The label is tied to the control; `hideLabel` hides it visually and keeps it as the name.
- `hint` and `error` are read with the control (`aria-describedby`, merged with one you pass).
  The control is marked `aria-invalid` only while there is an error.
- `required` shows an asterisk that screen readers skip: the control's own `required` says it.
- Error text uses `--lg-danger-text` (4.5:1 on paper and canvas, light and dark). Text is
  16px on touch screens, so iOS doesn't zoom in.
- `className` goes on the wrapper, `inputClassName` on the control; refs reach the control.

### Refraction (Chromium only)

Mount `<GlassFilter />` once near the root, then add `refract` (or `glass-refract`). Safari
and Firefox keep the plain blur.

## Using it in each kind of app

Pick one stylesheet, then the markup that fits your framework:

| App                                                          | Use                                                       |
| ------------------------------------------------------------ | --------------------------------------------------------- |
| Tailwind v4 (layered, as `@import 'tailwindcss'` loads it)   | `tailwind.css` (+ `dark.css`)                             |
| No Tailwind                                                  | `glass.css` (+ `dark.css`)                                |
| Own CSS unlayered, or must support browsers without `@layer` | `glass.unlayered.css` (+ `dark.unlayered.css`)            |
| Own classes named `.glass`, `.glass-thick`, ...; button only | `buttons.css` (+ `dark.css`), instead of the above        |
| React 18 or 19                                               | `@sofyan/glass/react` components, on top of that CSS file |
| Vue, Blade/Livewire or plain HTML                            | The classes directly, on top of that CSS file             |

With the unlayered build, the `lg-*` Tailwind colours (`bg-lg-paper`, ...) come from
`tailwind.css`, which you don't import. Copy its block into your own `@theme`:

```css
@theme inline {
  --color-lg-canvas: rgb(var(--lg-c-canvas));
  --color-lg-paper: rgb(var(--lg-c-paper));
  --color-lg-raised: rgb(var(--lg-c-raised));
  --color-lg-ink: rgb(var(--lg-c-ink));
  --color-lg-ink-2: rgb(var(--lg-c-ink-2));
  --color-lg-ink-3: rgb(var(--lg-c-ink-3));
  --color-lg-line: rgb(var(--lg-c-line));
  --color-lg-accent: var(--lg-accent, var(--color-primary, #0a84ff));
}
```

The `lg-sheet:` variant comes from `tailwind.css` too; [Sheet mode](#sheet-mode) has the
block to add it yourself.

Without React, use the [classes](#classes) in your templates:

```html
<button type="button" class="glass-btn">Share</button>
<button type="button" class="glass-btn glass-tinted glass-btn-lg">Buy tickets</button>
<nav class="glass glass-dark glass-pill">…</nav>
```

The swipe down to close comes from `@sofyan/glass/core`; see [Without React](#without-react).

## Playground

A page with every component, a lens to drag over an eye chart, and a theme tuner that gives you
the CSS to copy. It runs on the sources in `src/`:

```sh
pnpm site          # development server
pnpm site:build    # static files in site-dist/
pnpm test:browser  # the same page in Chromium, Firefox and WebKit, with axe
```

`test:browser` needs the browsers once (`pnpm exec playwright install`); `BROWSERS=chromium`
limits it to one.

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
