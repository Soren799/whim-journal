import { readFileSync } from 'node:fs'
import { deepStrictEqual, match } from 'node:assert/strict'

const json = file => JSON.parse(readFileSync(new URL('../' + file, import.meta.url), 'utf8'))
const pkg = json('package.json')
const lock = json('package-lock.json')
const metadata = ({ name, version }) => ({ name, version })
match(pkg.name, /^[a-z0-9]+(-[a-z0-9]+)*$/)
match(pkg.version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/)
for (const entry of [lock, lock.packages['']]) {
  deepStrictEqual(metadata(entry), metadata(pkg), 'Run npm install --package-lock-only to align name and version')
}
console.log(pkg.name, pkg.version)
