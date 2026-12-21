import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
const raiz = path.join(__dirname, '..', 'src', 'app', 'api')
const rutas: string[] = []
const rec = (d: string) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) rec(p); else if (f === 'route.ts') rutas.push(p) } }
rec(raiz)
test('rutas que usan getCtx y tocan tablas filtran por empresa (c.eid / empresa_id)', () => {
  const sin: string[] = []
  for (const p of rutas) {
    const s = fs.readFileSync(p, 'utf8')
    if (!/getCtx\(/.test(s) || !/\.from\('preda_/.test(s)) continue
    if (!/c\.eid|empresa_id|eid\b|acotar\(/.test(s)) sin.push(path.relative(raiz, p))
  }
  assert.deepEqual(sin, [], 'Rutas sin filtro de empresa: ' + sin.join(', '))
})
