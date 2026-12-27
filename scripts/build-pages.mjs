// The web build does not touch the signed-off single-file HTML or its QA reports.
import { build } from 'vite'
import { copyFile, readFile, writeFile } from 'node:fs/promises'
import { strict as assert } from 'node:assert'

const out = 'dist/pages'
const home = 'https://wolfiejustfine.github.io/gorgippia-proyavlenie/'
const release = 'https://github.com/wolfiejustfine/gorgippia-proyavlenie/releases/download/director-2026-12-27/'
const text = path => readFile(path, 'utf8')
await build({
  // The magnifier copies stylesheet rules into a shadow root. Its URLs resolve
  // against the page, so keep the full Pages subpath for every stylesheet asset.
  base: new URL(home).pathname,
  mode: 'pages',
  build: {
    outDir: out,
    // Keep dialogue together so a seek never waits for 52 sequential requests.
    // The browser can fetch and cache the larger media, fonts and meshes separately.
    assetsInlineLimit: file => /[/\\]director[/\\]voices[/\\]\d+\.mp3$/.test(file)
  }
})
for (const file of ['banner.jpg', 'anniversary.svg']) {
  await copyFile('web/' + file, out + '/' + file)
}
const licenses = await Promise.all(['three', '@fontsource-variable/golos-text', '@fontsource/cormorant-garamond']
  .map(async name => name + '\n\n' + await text('node_modules/' + name + '/LICENSE')))
await writeFile(out + '/licenses.txt', licenses.join('\n\n'))
const title = 'Проявление · 50 лет Горгиппии'
const description = 'Анапа, 1977–2027. Загляните в кабинет археолога, откройте пять коробок и соберите юбилейный альбом музея.'
const meta = `
  <link rel="canonical" href="${home}">
  <link rel="license" href="./licenses.txt">
  <link rel="preload" as="image" href="./banner.jpg">
  <meta name="description" content="${description}">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="ru_RU">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:url" content="${home}">
  <meta property="og:image" content="${home}banner.jpg">
  <meta property="og:image:alt" content="Юбилейное письмо и пять коробок на столе археолога">
  <meta name="twitter:card" content="summary_large_image">
  <style>${await text('web/pages.css')}</style>`
const arrival = `
  <div id="arrival">
    <img src="./banner.jpg" width="1680" height="690" fetchpriority="high" alt="${title}">
    <div role="status" id="arrivalStatus">Подготовка кабинета…</div>
    <noscript><style>#arrivalStatus{display:none}</style>Включите JavaScript для работы с предметами.</noscript>
    <a href="${release}gorgippia-720p.mp4">Скачать фильм · 6 минут · 22 МБ</a>
  </div>`
const file = out + '/index.html'
let page = await text(file)
assert(page.includes('<body>') && page.includes('id="preparing"') && page.includes('<script type="module"'))
page = page.replace('</head>', () => meta + '\n</head>').replace('<body>', () => '<body>' + arrival)
await writeFile(file, page)
console.log('Pages:', file)
