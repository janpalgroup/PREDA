import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
// Un componente declarado DENTRO de otro se recrea en cada render: si contiene cuadros de texto, el cursor se sale tras cada letra.
function archivos(d: string): string[] { return fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? archivos(path.join(d, e.name)) : /\.tsx$/.test(e.name) ? [path.join(d, e.name)] : []) }
test('ningún componente con campos de texto se declara dentro de otro componente', () => {
  const malos: string[] = []
  for (const f of archivos(path.join(__dirname, '..', 'src'))) {
    const L = fs.readFileSync(f, 'utf8').split('\n')
    L.forEach((l, i) => {
      const m = /^\s{2,}(?:const|function) ([A-Z][A-Za-z0-9]*)\s*(?:=\s*(?:\(|\w+\s*=>)|\()/.exec(l); if (!m) return
      if (/useState|useRef|useMemo|=\s*\[|=\s*\{|=\s*\w+\(/.test(l.split('=')[1] || '') && !/=>/.test(l)) return
      const ind = l.length - l.trimStart().length; let j = i + 1; while (j < L.length && (L[j].trim() === '' || L[j].length - L[j].trimStart().length > ind)) j++; const cuerpo = L.slice(i, j).join('\n'); const usado = new RegExp('<' + m[1] + '[\\s/>]').test(L.join('\n'))
      if (usado && /<input|<textarea|<select|PasswordInput/.test(cuerpo)) malos.push(path.relative(path.join(__dirname, '..'), f) + ':' + (i + 1) + ' ' + m[1])
    })
  }
  assert.deepEqual(malos, [])
})
