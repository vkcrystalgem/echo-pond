import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, extname, join } from 'node:path'

const root = join(import.meta.dirname, '..')
const dist = join(root, 'dist')
const read = file => readFileSync(join(dist, file), 'utf8')
const types = { '.mp3': 'audio/mpeg', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' }

function dataUrl(file) {
  const mime = types[extname(file)]
  if (!mime) throw new Error(`Unexpected asset: ${file}`)
  return `data:${mime};base64,${readFileSync(join(dist, file), 'base64')}`
}

// Vite emits one entry module and a stylesheet with URLs relative to its own file.
const page = read('index.html')
const script = page.match(/<script type="module"[^>]* src="([^"]+)"[^>]*><\/script>/)
const style = page.match(/<link rel="stylesheet"[^>]* href="([^"]+)"[^>]*>/)
if (!script || !style) throw new Error('Expected the Vite entry script and stylesheet')
const css = read(style[1]).replace(/url\(["']?([^"')]+)["']?\)/g, (_, file) =>
  `url("${dataUrl(join(dirname(style[1]), file))}")`)
const js = read(script[1]).replaceAll('./lotus.webp', dataUrl('lotus.webp'))
  .replace(/<\/script/gi, '<\\/script')
const audio = readdirSync(join(dist, 'audio')).filter(file => /^[A-Z]\.mp3$/.test(file)).sort()
  .map(file => `<audio preload="none" id="audio-${file[0]}" src="${dataUrl('audio/' + file)}"></audio>`)
  .join('\n')
const notices = read('notices.txt')

// A file:// copy has no web server or service worker. Use callbacks so dollar
// sequences in the bundled code and notices are copied literally.
const html = page
  .replace(/<link rel="(?:manifest|apple-touch-icon|preload)"[^>]*>/g, '')
  .replace('./icon-192.png', dataUrl('icon-192.png'))
  .replace('</body>', () => `${audio}\n</body>`)
  .replace(style[0], () => `<style>${css}</style>`)
  .replace(script[0], () => `<script type="module">${js}</script>`)
  .concat(`\n<!--\n${notices.replaceAll('-->', '-- >')}\n-->\n`)

writeFileSync(join(root, 'echo-pond.html'), html)
