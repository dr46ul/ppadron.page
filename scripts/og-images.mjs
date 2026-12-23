/**
 * `pnpm og` draws the images a shared link shows. Run it again after changing a
 * name, headline or tagline: no test compares the words in the pixels.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'

const LOCALES = ['en', 'es']
const FONT = 'https://fonts.googleapis.com/css2?family=Courier+Prime:wght@400;700'

// An image cannot follow the reader's system, so it always shows the terminal.
const terminal = readFileSync('app/assets/css/main.css', 'utf8')
  .match(/name: 'terminal';([^}]*)\}/)[1]
const colours = terminal.match(/--color-[\w-]+: [^;]+;/g).join('')

// Cropped to the drawing, and without the first `rect`, the favicon's tile.
const mark = readFileSync('public/favicon.svg', 'utf8')
  .replace('viewBox="0 0 640 640"', 'viewBox="110 148 410 410"')
  .replace(/<rect[^>]*>/, '')

const style = `
  :root { ${colours} }
  * { box-sizing: border-box; margin: 0 }
  body {
    position: relative; height: 630px; overflow: hidden;
    background: var(--color-base-100); color: var(--color-base-content);
    font: 40px/1 'Courier Prime'; -webkit-font-smoothing: antialiased;
  }
  .session { padding: 64px 72px }
  .session svg { position: absolute; left: 792px; top: 176px; width: 336px }
  .echo { display: flex; align-items: center; gap: 20px }
  .echo::after { content: ''; flex: 1; height: 2px; margin-right: -72px; background: var(--color-base-300) }
  .sign { color: var(--color-accent) }
  h1 { margin-top: 42px; font-size: 96px; line-height: 1; letter-spacing: -0.03em }
  .headline { margin-top: 10px; font-size: 38px; line-height: 1.2; color: var(--color-subtle) }
  .tagline { width: 680px; margin-top: 24px; font-size: 34px; line-height: 1.3; text-wrap: pretty; color: var(--color-body) }
  .prompt { position: absolute; left: 72px; bottom: 56px }
  .caret { display: inline-block; width: 1ch; height: 1.05em; translate: 0 0.18em; background: var(--color-accent) }
  .square { display: grid; place-items: center }
  .square svg { width: 430px }
`

function session({ name, headline, tagline }) {
  return `
  <body class="session">
    <p class="echo"><span class="sign">$</span><b>whoami</b></p>
    <h1>${name}</h1>
    <p class="headline">${headline}</p>
    <p class="tagline">${tagline}</p>
    <p class="prompt"><span class="sign">$</span> <span class="caret"></span></p>
    ${mark}
  </body>`
}

const browser = await chromium.launch()
try {
  const page = await browser.newPage()

  async function draw(file, width, body) {
    await page.setViewportSize({ width, height: 630 })
    await page.setContent(`<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="${FONT}"><style>${style}</style>${body}`)
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: `public/${file}`, type: 'png' })
  }

  for (const locale of LOCALES) {
    const { profile } = await import(pathToFileURL(resolve(`app/data/${locale}/profile.ts`)).href)
    await draw(`og-${locale}.png`, 1200, session(profile))
    // Offline, the page falls back to another typeface without an error.
    if (!await page.evaluate(() => [...document.fonts].some(font => font.status === 'loaded')))
      throw new Error('Courier Prime did not load, so the images are in the wrong typeface')
  }
  // The mark alone, for a small square preview where no text would be readable.
  await draw('og-square.png', 630, `<body class="square">${mark}</body>`)
}
finally {
  await browser.close()
}
