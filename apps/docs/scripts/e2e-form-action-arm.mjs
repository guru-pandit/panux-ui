/**
 * MANUAL real-browser regression guard for ISSUE-F1B-1 (the Form `action` arm must run the action when
 * JavaScript is on). jsdom cannot see the bug: it dispatches submit events with a plain function call, while a
 * real browser ignores `form.requestSubmit()` during the "firing submission events" flag, so a re-submit from a
 * microtask of the first submit event never fires a second event (Chromium and WebKit never ran the action,
 * Firefox only on Enter). The core unit test models that constraint
 * (`packages/core/src/Form/Form.action.dispatch.test.tsx`); this script proves it in the three real engines.
 *
 * It is not part of `pnpm test` (Playwright and its browsers are not a repository dependency). Run it against a
 * running docs server (dev or `next start`):
 *
 *   pnpm --filter docs dev                       # in another terminal
 *   node apps/docs/scripts/e2e-form-action-arm.mjs [chromium|firefox|webkit ...]
 *
 * Environment: `BASE` (default http://localhost:3000); `PLAYWRIGHT_CORE` (a module specifier or a file URL for
 * `playwright-core`, when it is not installed next to the repository; the browsers must be installed, for
 * example with `npx playwright install chromium firefox webkit`). Exit code 1 when any check fails.
 *
 * What it checks, per engine, in the "Action Arm and Server Actions" demo of /docs/components/form: a click on
 * Form.Submit and Enter in the text field each run the action exactly once (`data-state` goes pending, then
 * error, because the demo's controlled state keeps the last result, and the Form announces the pending and the error label once each); a blank required field is blocked
 * and the action does not run.
 */
/* global window, document, setInterval -- used inside page.evaluate callbacks, which run in the browser. */
const log = (line) => process.stdout.write(`${line}\n`);
const BASE = process.env.BASE ?? 'http://localhost:3000';
const requested = process.argv.slice(2);
const engines = requested.length > 0 ? requested : ['chromium', 'firefox', 'webkit'];

async function loadPlaywright() {
  const candidates = [process.env.PLAYWRIGHT_CORE, 'playwright-core', 'playwright'].filter(Boolean);
  for (const candidate of candidates) {
    try {
      return await import(candidate);
    } catch {
      // try the next one
    }
  }
  throw new Error('playwright-core was not found. Install it, or set PLAYWRIGHT_CORE to its module specifier or file URL.');
}

const playwright = await loadPlaywright();
let failures = 0;

function check(engine, name, ok, detail = '') {
  log(`${ok ? 'PASS' : 'FAIL'} [${engine}] ${name}${detail ? ` (${detail})` : ''}`);
  if (!ok) failures += 1;
}

/** Runs one submit gesture and returns the distinct `data-state` values and the announcements it produced. */
async function observe(page, form, gesture) {
  await page.evaluate(() => {
    window.__announced = [];
    let last = '';
    window.__announcerTimer ??= setInterval(() => {
      const live = document.querySelector('[data-panux-announcer] [aria-live=polite]');
      const text = live ? live.textContent : '';
      if (text && text !== last) window.__announced.push(text);
      last = text;
    }, 10);
  });
  const states = new Set();
  await gesture();
  for (let tick = 0; tick < 30; tick += 1) {
    await page.waitForTimeout(100);
    states.add(await form.evaluate((element) => element.dataset.state));
  }
  const announced = await page.evaluate(() => window.__announced);
  return { states: [...states], announced };
}

for (const engine of engines) {
  const browser = await playwright[engine].launch();
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  try {
    await page.goto(`${BASE}/docs/components/form`, { waitUntil: 'networkidle' });
    const form = page.locator('xpath=//h3[@id="action-arm-and-server-actions"]/following::form[1]');
    await form.scrollIntoViewIfNeeded();
    const email = form.locator('input[name=email]');
    const submit = form.locator('button[type=submit]');
    // Wait for hydration: the arm sets noValidate on the form once React is running.
    await page.waitForFunction(
      (selector) => document.evaluate(selector, document, null, 9, null).singleNodeValue?.noValidate === true,
      '//h3[@id="action-arm-and-server-actions"]/following::form[1]',
    );

    const click = await observe(page, form, () => submit.click());
    check(engine, 'a click runs the action (pending, then error)', click.states.includes('pending') && click.states.includes('error'), click.states.join(','));
    check(engine, 'the pending label is announced once', click.announced.filter((text) => text === 'Subscribing').length === 1, JSON.stringify(click.announced));
    check(engine, 'the error label is announced once', click.announced.filter((text) => text.startsWith('Not subscribed')).length === 1);

    await page.waitForFunction(
      (selector) => document.evaluate(selector, document, null, 9, null).singleNodeValue?.dataset.state !== 'pending',
      '//h3[@id="action-arm-and-server-actions"]/following::form[1]',
      { timeout: 6000 },
    );
    const enter = await observe(page, form, () => email.press('Enter'));
    check(engine, 'Enter in the field runs the action (pending, then error)', enter.states.includes('pending') && enter.states.includes('error'), enter.states.join(','));
    check(engine, 'the pending label is announced once for Enter', enter.announced.filter((text) => text === 'Subscribing').length === 1, JSON.stringify(enter.announced));

    await page.waitForFunction(
      (selector) => document.evaluate(selector, document, null, 9, null).singleNodeValue?.dataset.state !== 'pending',
      '//h3[@id="action-arm-and-server-actions"]/following::form[1]',
      { timeout: 6000 },
    );
    await email.fill('');
    const blocked = await observe(page, form, () => submit.click());
    check(engine, 'a blank required field is blocked: the action does not run', !blocked.states.includes('pending'), blocked.states.join(','));
  } catch (error) {
    check(engine, 'the run did not throw', false, String(error).slice(0, 200));
  } finally {
    await browser.close();
  }
}

log(failures === 0 ? 'All checks passed.' : `${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
