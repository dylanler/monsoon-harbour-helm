// Bundle a local, network-independent copy that can also be opened over file://.
import { build } from 'vite'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
const result = await build({
  configFile: false,
  logLevel: 'error',
  build: {
    write: false,
    assetsInlineLimit: Infinity,
    rolldownOptions: { output: { codeSplitting: false } },
  },
})
const { output } = Array.isArray(result) ? result[0] : result
const css = output.find((asset) => asset.fileName.endsWith('.css')).source
const js = output.find((asset) => asset.type === 'chunk' && asset.isEntry).code
const licenseFiles = [
  'three',
  '@fontsource/ibm-plex-mono',
  '@fontsource/barlow',
  '@fontsource/barlow-condensed',
]
const credits = await Promise.all(
  licenseFiles.map((name) => readFile('node_modules/' + name + '/LICENSE', 'utf8')),
)
let page = (await readFile('index.html', 'utf8'))
  .replace('</head>', () => '<style>' + css + '</style></head>')
  .replace(
    '<script type="module" src="/src/main.ts"></script>',
    () => '<script type="module">' + js.replaceAll('</script', '<\\/script') + '</script>',
  )
for (const file of ['timber.webp', 'tide.webp', 'monsoon.webp', 'helm.svg']) {
  const bytes = await readFile('public/' + file)
  const type = file.endsWith('.webp') ? 'webp' : 'svg+xml'
  page = page.replaceAll('/' + file, 'data:image/' + type + ';base64,' + bytes.toString('base64'))
}
for (const file of ['score.mp3', 'intro.mp3', 'payoff.mp3']) {
  try {
    const bytes = await readFile('public/' + file)
    page = page.replaceAll('/' + file, 'data:audio/mpeg;base64,' + bytes.toString('base64'))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}
page += '\n<!--\n' + credits.join('\n') + '\n-->'
await mkdir('standalone', { recursive: true })
await writeFile('standalone/Monsoon-Helm.html', page)
console.log('Created standalone/Monsoon-Helm.html')
