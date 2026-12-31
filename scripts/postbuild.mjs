import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const libraries = [
  'react', 'react-dom', 'scheduler', 'lucide-react',
  '@fontsource-variable/lora', '@fontsource-variable/nunito-sans',
]
const notices = libraries.map(name =>
  name + '\n\n' + readFileSync('node_modules/' + name + '/LICENSE', 'utf8'))
writeFileSync('dist/notices.txt', notices.join('\n\n'))

// Precache only files shipped by this build. A changed asset gets a new cache.
const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter(item => item.isFile() && item.name !== 'sw.js')
  .map(item => relative('dist', join(item.parentPath, item.name)).split(sep).join('/'))
  .sort()
const worker = readFileSync('scripts/worker.js', 'utf8')
const hash = createHash('sha256').update(worker)
for (const path of files) hash.update(path).update(readFileSync('dist/' + path))
const version = hash.digest('hex').slice(0, 16)
writeFileSync('dist/sw.js', `const version = '${version}'\nconst files = ${JSON.stringify(files)}\n` + worker)
