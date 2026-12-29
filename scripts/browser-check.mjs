// Runs the built playground in real browsers: what jsdom cannot see (layout, top layer, the
// lens, focus through a native dialog), and axe for accessibility, in light and dark, on a
// desktop and a phone size. Needs `playwright install` once.
//
//   pnpm test:browser                    all checks
//   BROWSERS=chromium pnpm test:browser  in one browser
//   SCREENSHOTS=dir pnpm test:browser    and a picture of each page
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as playwright from 'playwright';
import { preview } from 'vite';

const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core'), 'utf8');
const shots = process.env.SCREENSHOTS;
if (shots) mkdirSync(shots, { recursive: true });

const SIZES = [
  { name: 'desktop', viewport: { width: 1280, height: 860 } },
  { name: 'phone', viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true },
];
const ENGINES = (process.env.BROWSERS ?? 'chromium,firefox,webkit').split(',');
const SCHEMES = ['light', 'dark'];
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const server = await preview({ root: 'site', preview: { port: 0 }, logLevel: 'error' });
const url = server.resolvedUrls.local[0];
let failed = 0;

async function check(name, run) {
  try {
    await run();
    console.log(`  ✓ ${name}`);
  } catch (error) {
    failed += 1;
    console.error(
      `  ✗ ${name}\n    ${String(error.message).split('\n').slice(0, 12).join('\n    ')}`,
    );
  }
}

/** axe over the page as it is now: no violation of WCAG 2.2 A or AA. */
async function accessible(page) {
  await page.evaluate(axeSource);
  const violations = await page.evaluate(
    (tags) =>
      window.axe
        .run(document, { runOnly: { type: 'tag', values: tags } })
        .then((result) =>
          result.violations.flatMap((rule) =>
            rule.nodes.map((node) => `${rule.id}: ${node.target} ${node.failureSummary}`),
          ),
        ),
    WCAG,
  );
  assert.deepEqual(violations, []);
}

const settled = (page) =>
  page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation.effect.getComputedTiming().endTime !== Infinity)
        .map((animation) => animation.finished.catch(() => {})),
    ).then(() => {}),
  );

async function behaves(page, engine) {
  // Playwright's Firefox crashes when a role query follows axe in one page, whatever the page
  // holds. There axe runs on a page of its own only (below), not in the middle of these.
  const accessibleHere = () => (engine === 'firefox' ? undefined : accessible(page));
  const focused = () => page.evaluate(() => document.activeElement?.textContent?.trim());

  await check('the lens bends the chart only where the engine can', async () => {
    const lens = page.locator('.bench-lens');
    assert.equal(await lens.getAttribute('data-lg-lens'), engine === 'chromium' ? '' : null);
    if (engine !== 'chromium') return;
    // The same lens, first flat, then bending: the pixels at its edge must differ.
    const picture = async (depth) => {
      await page.getByLabel('Glass depth').fill(depth);
      await page.waitForTimeout(150);
      return (await lens.screenshot()).toString('base64');
    };
    assert.notEqual(await picture('0'), await picture('60'));
  });

  await check('the lens moves with the arrow keys and stays on the chart', async () => {
    const lens = page.locator('.bench-lens');
    const before = await lens.boundingBox();
    await lens.press('ArrowLeft');
    const after = await lens.boundingBox();
    assert.equal(Math.round(before.x - after.x), 16);
    for (let i = 0; i < 80; i++) await lens.press('ArrowLeft');
    const stage = await page.locator('.bench-stage').boundingBox();
    assert.equal(Math.round((await lens.boundingBox()).x), Math.round(stage.x));
  });

  await check('a press on the chart brings the lens there', async () => {
    const stage = await page.locator('.bench-stage').boundingBox();
    const lens = page.locator('.bench-lens');
    await page.locator('.bench-stage').click({ position: { x: stage.width - 5, y: 60 } });
    await page.waitForTimeout(50);
    const box = await lens.boundingBox();
    assert.equal(Math.round(box.x + box.width), Math.round(stage.x + stage.width));
  });

  await check('a long label wraps and is not cut short', async () => {
    const cut = await page.evaluate(() => {
      const labels = [
        ...document.querySelectorAll('.glass-segment-label, .glass-tabbar-item-label'),
      ];
      const before = labels.map((node) => node.textContent);
      for (const node of labels) node.textContent = 'Every single one';
      const found = labels.filter((node) => {
        const box = node.getBoundingClientRect();
        const around = node.closest('.glass-segment, .glass-tabbar-item').getBoundingClientRect();
        return (
          (node.scrollWidth > node.clientWidth + 1 &&
            getComputedStyle(node).display !== 'inline') ||
          box.bottom > around.bottom + 1
        );
      }).length;
      labels.forEach((node, index) => (node.textContent = before[index]));
      return found;
    });
    assert.equal(cut, 0);
  });

  await check('a press on the row flips a switch', async () => {
    const control = page.getByRole('switch', { name: 'Waiting list' });
    await page.getByText('Waiting list').click();
    assert.equal(await control.isChecked(), true);
  });

  await check('the segmented thumb sits under the chosen option', async () => {
    const group = page.getByRole('radiogroup', { name: 'Range' });
    await group.getByRole('radio', { name: 'Month' }).click();
    await settled(page);
    const thumb = await group.locator('.glass-segmented-thumb').boundingBox();
    const segment = await group.locator('.glass-segment', { hasText: 'Month' }).boundingBox();
    assert.ok(Math.abs(thumb.x - segment.x) < 1.5, `${thumb.x} is not ${segment.x}`);
    assert.ok(Math.abs(thumb.width - segment.width) < 1.5);
  });

  await check('right to left, every thumb stays in its track', async () => {
    await page.evaluate(() => {
      document.documentElement.dir = 'rtl';
    });
    await settled(page);
    const group = page.getByRole('radiogroup', { name: 'Range' });
    const thumb = await group.locator('.glass-segmented-thumb').boundingBox();
    const segment = await group.locator('.glass-segment', { hasText: 'Month' }).boundingBox();
    assert.ok(Math.abs(thumb.x - segment.x) < 1.5, `segmented: ${thumb.x} is not ${segment.x}`);
    // The knob of a switch that is on sits at the end of the row: on the left here.
    const knob = await page
      .getByRole('switch', { name: 'Door sales' })
      .evaluate((node) => Number.parseFloat(getComputedStyle(node, '::before').left));
    assert.ok(knob >= 0 && knob < 6, `switch: the knob is ${knob}px from the left`);
    await page.evaluate(() => document.documentElement.removeAttribute('dir'));
    await settled(page);
  });

  await check('the slider moves with the keys and says its value in words', async () => {
    const slider = page.getByRole('slider', { name: 'House lights' });
    await slider.press('ArrowRight');
    assert.equal(await slider.getAttribute('aria-valuetext'), '41%');
  });

  await check('a popover takes focus, stays on screen and gives focus back on Esc', async () => {
    await page.getByRole('button', { name: 'Filter' }).click();
    const panel = page.getByRole('dialog', { name: 'Filter' });
    await settled(page);
    const box = await panel.boundingBox();
    const { width } = page.viewportSize();
    assert.ok(box.x >= 0 && box.x + box.width <= width, JSON.stringify(box));
    assert.equal(await panel.evaluate((node) => node.contains(document.activeElement)), true);
    await accessibleHere();
    await page.keyboard.press('Escape');
    assert.equal(await panel.count(), 0);
    assert.equal(await focused(), 'Filter');
  });

  await check('the command palette runs what was typed', async () => {
    await page.keyboard.press('Control+k');
    const input = page.getByRole('combobox', { name: 'Command palette' });
    await settled(page);
    await accessibleHere();
    await input.fill('sheet');
    const found = await page.locator('.glass-command').getByRole('option').allInnerTexts();
    assert.equal(found.length, 1);
    assert.match(found[0], /^Overlays/);
    await input.fill('dark');
    assert.equal(await page.locator('.glass-command').getByRole('option').count(), 1);
    await input.press('Enter');
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
    assert.equal(await input.count(), 0);
    await page.evaluate(() => localStorage.clear());
  });

  await check('a sheet opens as a modal and Esc closes it', async () => {
    await page.getByRole('button', { name: 'Open sheet' }).click();
    const sheet = page.getByRole('dialog', { name: 'Doors and running times' });
    await settled(page);
    await accessibleHere();
    await page.keyboard.press('Escape');
    await sheet.waitFor({ state: 'hidden' });
  });
}

async function pointer(page) {
  await check('a tooltip shows on hover, holds under the pointer and hides on Esc', async () => {
    const button = page.getByRole('button', { name: 'Copy link' });
    await button.hover();
    const tooltip = page.getByRole('tooltip');
    await tooltip.waitFor();
    await tooltip.hover();
    await page.waitForTimeout(300);
    assert.equal(await tooltip.count(), 1);
    await page.keyboard.press('Escape');
    assert.equal(await tooltip.count(), 0);
  });

  await check('a lit surface follows the pointer', async () => {
    const panel = page.locator('.tuner-panel');
    await panel.hover({ position: { x: 40, y: 30 } });
    await page.waitForFunction(
      () =>
        document.querySelector('.tuner-panel').style.getPropertyValue('--lg-light-x') === '40px',
    );
  });
}

for (const type of ENGINES.map((name) => playwright[name])) {
  const browser = await type.launch();
  for (const { name, ...size } of SIZES) {
    for (const colorScheme of SCHEMES) {
      console.log(`${type.name()} ${name} ${colorScheme}`);
      const context = await browser.newContext({ ...size, colorScheme });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        // A blocked web font is the network's business, not the page's.
        if (message.type() === 'error' && !message.text().includes('Failed to load resource')) {
          errors.push(message.text());
        }
      });
      await page.goto(url, { waitUntil: 'load' });
      await page.locator('.bench-lens').waitFor();
      await settled(page);
      if (shots) {
        const path = `${shots}/${type.name()}-${name}-${colorScheme}`;
        await page.screenshot({ path: `${path}.png` });
        await page.screenshot({ path: `${path}-full.png`, fullPage: true });
      }

      await check('no sideways scroll', async () => {
        const { inner, scroll } = await page.evaluate(() => ({
          inner: window.innerWidth,
          scroll: document.documentElement.scrollWidth,
        }));
        assert.ok(scroll <= inner, `the page is ${scroll}px wide in a ${inner}px window`);
      });
      // WCAG 1.4.10 Reflow: 320 CSS px is 1280px zoomed in to 400%.
      if (name === 'phone' && colorScheme === 'light') {
        await check('nothing is cut off at 320px wide', async () => {
          await page.setViewportSize({ width: 320, height: 640 });
          const cut = await page.evaluate(() =>
            Array.from(
              document.querySelectorAll('.glass-btn, .glass-tabbar, .glass-segmented, .glass'),
            )
              .filter((node) => {
                const box = node.getBoundingClientRect();
                return box.width > 0 && !node.closest('.bench-stage') && box.right > 321;
              })
              .map((node) => `${node.className} ${node.textContent.slice(0, 30)}`),
          );
          assert.deepEqual(cut, []);
          assert.ok((await page.evaluate(() => document.documentElement.scrollWidth)) <= 320);
          await page.setViewportSize(size.viewport);
        });
      }
      await check('axe finds nothing', () => accessible(page));
      // The behaviour does not depend on the theme: once per size is enough.
      if (colorScheme === 'light') {
        await page.reload();
        await page.locator('.bench-lens').waitFor();
        if (name === 'desktop') await pointer(page);
        await behaves(page, type.name());
      }
      await check('no errors in the console', async () => assert.deepEqual(errors, []));
      await context.close();
    }
  }
  await browser.close();
}

await server.close();
if (failed > 0) {
  console.error(`\n${failed} failed`);
  process.exitCode = 1;
}
