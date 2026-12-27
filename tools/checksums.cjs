'use strict'
// Preserve the original macOS resource allowlist. Never glob .env, app state or user data.
const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const root = path.resolve(__dirname, '..')
const manifest = path.join(root, 'mac', 'checksums.txt')
const flags = process.argv.slice(2)
if (flags.length > 1 || (flags.length && flags[0] !== '--write')) {
  throw Error('Usage: node tools/checksums.cjs [--write]')
}
const names = [
  'beam.cjs', 'mac/service.cjs', 'mac/launcher.applescript',
  'public/app.js', 'public/beam.png', 'public/icon.svg', 'public/index.html',
  'public/manifest.webmanifest', 'public/sky.svg', 'public/style.css',
  'Install.command', 'Search-Key.command', 'Start.command', 'Stop.command',
  'Uninstall.command', '.env.example', 'THIRD-PARTY.txt', 'README.md',
]
const lines = names.map(name => {
  const file = path.join(root, name)
  if (!fs.lstatSync(file).isFile()) throw Error('Expected regular file: ' + name)
  const hash = createHash('sha256').update(fs.readFileSync(file)).digest('hex')
  return hash + '  ' + name
})
const expected = lines.join('\n') + '\n'
if (flags[0] === '--write') {
  fs.writeFileSync(manifest, expected)
  console.log('Updated mac/checksums.txt. Review its diff before committing.')
} else {
  const current = fs.readFileSync(manifest, 'utf8')
  if (current !== expected) {
    const recorded = new Set(current.split('\n'))
    const changed = names.filter((_, i) => !recorded.has(lines[i]))
    console.error('Manifest mismatch:', changed.join(', ') || 'order, line endings or unexpected entries')
    process.exitCode = 1
  } else console.log('Verified', names.length, 'macOS resources')
}
