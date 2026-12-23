/**
 * Runs one Command in a real browser and reports the block it printed: where
 * it sits in the window, whether the page followed it to the foot, and any
 * console error, with a screenshot of the window to look at. With no Command
 * it looks at the page as a Visitor first finds it.
 *
 *   pnpm look "ls ~/experience"
 *   pnpm look "cat ~/recommendations" --width 390 --height 844 --scheme light
 *   pnpm look "whoami" --keys "Meta+k,c,a,ArrowDown"
 *   pnpm look --selector footer --freeze 0
 *   pnpm look --path /es --keys "Meta+k"
 *
 * happy-dom lays nothing out, so this is how a change to layout, scrolling,
 * focus or colour gets seen (docs/agents/testing.md). It drives the dev server
 * already running from this checkout when there is one, read from Nuxt's own
 * lock file, and starts one for the run otherwise: a second `nuxt dev` beside
 * a live one refuses to start.
 */
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright-core'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    width: { type: 'string', default: '1100' },
    height: { type: 'string', default: '800' },
    scheme: { type: 'string', default: 'dark' },
    // Each Locale is a page of its own, at its own path.
    path: { type: 'string', default: '/' },
    // Pressed in order once the Command has printed, comma-separated in
    // Playwright's spelling, for what only the keyboard opens or moves.
    keys: { type: 'string', default: '' },
    // Scrolled to and shot alone, with its box in the report, for what sits
    // outside the window or is too small to judge in a whole-window shot.
    selector: { type: 'string', default: '' },
    // Every animation paused this many ms in. A blink otherwise lands in
    // whichever phase the shot happens to catch.
    freeze: { type: 'string', default: '' },
    out: {
      type: 'string',
      default: join(tmpdir(), 'look.png'),
    },
  },
})

const command = positionals.join(' ')

/** The live dev server's URL, or `undefined` when the lock is missing or stale. */
function runningServer() {
  try {
    const lock = JSON.parse(readFileSync('.nuxt/nuxt.lock', 'utf8'))
    process.kill(lock.pid, 0)
    return lock.url
  }
  catch {
    return undefined
  }
}

async function startServer() {
  const port = 3000 + Math.floor(Math.random() * 1000)
  const url = `http://localhost:${port}/`
  // Not through `pnpm exec`: killing that leaves the nuxt it started running.
  const server = spawn('node_modules/.bin/nuxt', [
    'dev',
    '--host',
    'localhost',
    '--port',
    String(port),
  ], {
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  // Also when the browser fails to launch or the run is cut short.
  process.on('exit', () => server.kill())
  process.on('SIGINT', () => process.exit(130))
  process.on('SIGTERM', () => process.exit(143))

  let log = ''
  server.stdout.on('data', chunk => log += chunk)
  server.stderr.on('data', chunk => log += chunk)

  const deadline = AbortSignal.timeout(120_000)
  while (!deadline.aborted && server.exitCode === null) {
    const response = await fetch(url, { signal: deadline }).catch(() => undefined)
    if (response?.ok)
      return { url, server }
    // Nuxt answers 503 while it starts, so any other refusal is the page's own.
    if (response && response.status !== 503)
      fail(`the page answered ${response.status}`, log)
    await new Promise(resolve => setTimeout(resolve, 250))
  }
  fail(deadline.aborted
    ? 'nuxt dev did not answer within two minutes'
    : `nuxt dev exited with ${server.exitCode}`, log)
}

function fail(reason, log) {
  console.error(`${log.trim()}\n\npnpm look: ${reason}; its log is above.`)
  process.exit(1)
}

const live = runningServer()
const { url, server } = live
  ? { url: live, server: undefined }
  : await startServer()

const browser = await chromium.launch()
try {
  const page = await browser.newPage({
    viewport: {
      width: Number(values.width),
      height: Number(values.height),
    },
    colorScheme: values.scheme,
  })
  const errors = []
  page.on('console', message => message.type() === 'error' && errors.push(message.text()))
  page.on('pageerror', error => errors.push(error.message))

  await page.goto(new URL(values.path, url).href, { waitUntil: 'networkidle' })

  // What the page asks the server for once it has loaded, such as a payload a
  // client-side navigation fetches.
  const fetched = []
  page.on('request', (request) => {
    if (['fetch', 'xhr', 'document'].includes(request.resourceType()))
      fetched.push(new URL(request.url()).pathname)
  })
  if (command)
    await run(page, command)

  for (const key of values.keys.split(',').filter(Boolean))
    await page.keyboard.press(key)
  if (values.keys)
    await page.waitForTimeout(300)

  if (values.freeze) {
    await page.evaluate(ms => document.getAnimations().forEach((animation) => {
      animation.pause()
      animation.currentTime = ms
    }), Number(values.freeze))
  }

  const target = values.selector
    ? page.locator(values.selector).first()
    : undefined
  await target?.scrollIntoViewIfNeeded()

  const report = await page.evaluate(({ command, selector }) => {
    const box = element => element && (({ top, left, width, height }) => ({
      top: Math.round(top),
      left: Math.round(left),
      width: Math.round(width),
      height: Math.round(height),
    }))(element.getBoundingClientRect())
    const block = command
      ? box([
          ...document.querySelectorAll('[data-entry]'),
        ].at(-1))
      : undefined
    return {
      ...(block && { blockTop: block.top, blockHeight: block.height }),
      ...(selector && { selected: box(document.querySelector(selector)) ?? 'no match' }),
      window: `${window.innerWidth}×${window.innerHeight}`,
      location: location.pathname,
      atFoot: Math.ceil(window.scrollY + window.innerHeight) >= document.body.scrollHeight - 1,
      focus: document.activeElement?.id
        || document.activeElement?.getAttribute('aria-label')
        || document.activeElement?.tagName.toLowerCase(),
    }
  }, { command, selector: values.selector })
  await (target ?? page).screenshot({ path: values.out })

  console.log(JSON.stringify({
    server: url,
    path: values.path,
    command: command || undefined,
    ...report,
    fetchedAfterLoad: fetched,
    consoleErrors: errors,
    screenshot: values.out,
  }, null, 2))
}
finally {
  await browser.close()
  server?.kill()
}

/** Types the Command at the prompt and waits for its block to print and the page to stop scrolling. */
async function run(page, command) {
  const before = await page.locator('[data-entry]').count()
  await page.fill('#prompt', command)
  await page.press('#prompt', 'Enter')

  // Printed once the think caret is gone from the new block; settled once a
  // smooth scroll has stopped moving the page.
  await page.locator('[data-entry]').nth(before).waitFor()
  await page.waitForFunction(() => !document.querySelector('[data-entry]:last-child .session-busy'))
  let scrollY = -1
  while (scrollY !== await page.evaluate(() => window.scrollY)) {
    scrollY = await page.evaluate(() => window.scrollY)
    await page.waitForTimeout(250)
  }
}
