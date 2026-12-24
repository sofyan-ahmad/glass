import { StrictMode, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Glass,
  GlassButton,
  GlassCommand,
  GlassLight,
  GlassSegmented,
  GlassSlider,
  GlassSwitch,
  GlassToasts,
  useGlassCommandKey,
  type GlassCommandItem,
} from '../src/react';
import '../src/glass.css';
import '../src/controls.css';
import '../src/dark.css';
import { version } from '../package.json';
import { Bench } from './Bench';
import { CodeBlock } from './CodeBlock';
import { Gallery } from './Gallery';
import { Auto, Moon, Search, Sun } from './icons';
import './site.css';
import { DEFAULT_THEME, themeTokens, useTheme, type Appearance, type Theme } from './theme';

const APPEARANCES = [
  { value: 'light', label: 'Light', icon: <Sun size={18} /> },
  { value: 'dark', label: 'Dark', icon: <Moon size={18} /> },
  { value: 'system', label: 'Same as the system', icon: <Auto size={18} /> },
] as const;

const PLACES = [
  ['bench', 'Lens bench'],
  ['theme', 'Theme'],
  ['buttons', 'Buttons'],
  ['choices', 'Switch, checkbox, radio'],
  ['overlays', 'Overlays'],
  ['navigation', 'Tabs, tab bar, accordion'],
  ['fields', 'Fields'],
  ['ranges', 'Segmented control and slider'],
  ['status', 'Status'],
  ['install', 'Install'],
] as const;

const ACCENTS = [
  ['#1f5eff', 'Cobalt'],
  ['#0b7a53', 'Bottle green'],
  ['#c22f3d', 'Signal red'],
  ['#7a3fd1', 'Violet'],
  ['#8a5a00', 'Amber'],
] as const;

function ThemeTuner({ theme, change }: { theme: Theme; change: (part: Partial<Theme>) => void }) {
  const css = useMemo(() => {
    const lines = Object.entries(themeTokens(theme)).map(([name, value]) => `  ${name}: ${value};`);
    return `:root {\n${lines.join('\n')}\n}`;
  }, [theme]);
  return (
    <div className="tuner">
      <Glass shape="xl" thickness="thick" lit className="tuner-panel">
        <div>
          <span className="glass-field-label" id="accent-label">
            Accent
          </span>
          <div className="swatches" role="group" aria-labelledby="accent-label">
            {ACCENTS.map(([colour, name]) => (
              <button
                key={colour}
                type="button"
                className="swatch"
                aria-label={name}
                aria-pressed={theme.accent === colour}
                style={{ backgroundColor: colour }}
                onClick={() => change({ accent: colour })}
              />
            ))}
            <input
              id="accent-custom"
              type="color"
              aria-label="Another colour"
              value={theme.accent}
              onChange={(e) => change({ accent: e.target.value })}
            />
          </div>
        </div>
        <GlassSlider
          label="Blur"
          max={60}
          value={theme.blur}
          onChange={(e) => change({ blur: e.target.valueAsNumber })}
          showValue
          formatValue={(n) => `${n} px`}
        />
        <GlassSlider
          label="Corner radius"
          max={28}
          value={theme.radius}
          onChange={(e) => change({ radius: e.target.valueAsNumber })}
          showValue
          formatValue={(n) => `${n} px`}
        />
        <GlassSwitch
          label="Capsule buttons"
          position="end"
          checked={theme.capsules}
          onChange={(e) => change({ capsules: e.target.checked })}
        />
        <GlassButton
          variant="outline"
          onClick={() => change({ ...DEFAULT_THEME, appearance: theme.appearance })}
        >
          Reset
        </GlassButton>
      </Glass>
      <CodeBlock code={css} label="Copy the theme CSS" />
    </div>
  );
}

function App() {
  const { theme, change } = useTheme();
  const [palette, setPalette] = useState(false);
  useGlassCommandKey(() => setPalette((open) => !open));

  const commands: GlassCommandItem[] = [
    ...PLACES.map(([id, label]) => ({
      id,
      label,
      group: 'Go to',
      onSelect: () => {
        document.getElementById(id)?.scrollIntoView();
        history.replaceState(null, '', `#${id}`);
      },
    })),
    ...APPEARANCES.map(({ value, label, icon }) => ({
      id: `appearance-${value}`,
      label,
      icon,
      group: 'Appearance',
      keywords: ['theme', 'mode'],
      onSelect: () => change({ appearance: value }),
    })),
  ];

  return (
    <>
      <a className="skip" href="#main">
        Skip to the content
      </a>
      <GlassLight />
      <GlassToasts position="bottom" />
      <GlassCommand
        open={palette}
        onClose={() => setPalette(false)}
        items={commands}
        placeholder="Find a component or a setting"
      />

      <header className="bar-wrap">
        <Glass shape="pill" lit className="bar">
          <strong className="bar-name">glass</strong>
          <span className="bar-version">{version}</span>
          <GlassButton
            variant="ghost"
            pill
            aria-keyshortcuts="Meta+K Control+K"
            onClick={() => setPalette(true)}
          >
            <Search size={18} />
            <span className="bar-search">Search</span>
          </GlassButton>
          <GlassSegmented<Appearance>
            label="Appearance"
            iconOnly
            options={APPEARANCES}
            value={theme.appearance}
            onChange={(appearance) => change({ appearance })}
          />
        </Glass>
      </header>

      <main id="main">
        <section id="bench" className="hero">
          <div className="hero-text">
            <h1>Glass that bends the page</h1>
            <p>
              A translucent material in CSS, and accessible React components made of it. Drag the
              lens over the chart. Its edge refracts by Snell’s law.
            </p>
          </div>
          <Bench />
        </section>

        <section id="theme">
          <h2>Make it yours</h2>
          <p className="lead">
            Every value is a custom property. Change them here, see the whole page follow, and copy
            the CSS.
          </p>
          <ThemeTuner theme={theme} change={change} />
        </section>

        <section>
          <h2>Components</h2>
          <p className="lead">
            Built on native elements where the browser has one, and on the ARIA patterns where it
            has none.
          </p>
          <Gallery />
        </section>

        <section id="install">
          <h2>Install</h2>
          <div className="install">
            <CodeBlock code="pnpm add @sofyan/glass" label="Copy the install command" />
            <CodeBlock
              label="Copy the imports"
              code={`@import 'tailwindcss';                    /* optional */
@import '@sofyan/glass/tailwind.css';     /* or glass.css, without Tailwind */
@import '@sofyan/glass/controls.css';     /* switch, slider, lens, palette, ... */
@import '@sofyan/glass/dark.css';         /* optional: class="dark" */`}
            />
            <CodeBlock
              label="Copy the lens example"
              code={`import { GlassLens, GlassLight } from '@sofyan/glass/react';

<GlassLight />                {/* once, near the root */}
<GlassLens lit bezel={46} depth={60} ior={1.5}>…</GlassLens>`}
            />
          </div>
          <table>
            <caption>What each browser draws</caption>
            <thead>
              <tr>
                <th scope="col">Part</th>
                <th scope="col">Chrome, Edge</th>
                <th scope="col">Safari</th>
                <th scope="col">Firefox</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Glass, controls, light</th>
                <td>Yes</td>
                <td>Yes</td>
                <td>Yes</td>
              </tr>
              <tr>
                <th scope="row">Refraction at the edge</th>
                <td>Yes, on https</td>
                <td>Clear, blurred glass</td>
                <td>Clear, blurred glass</td>
              </tr>
            </tbody>
          </table>
        </section>
      </main>
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
