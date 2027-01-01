import test from 'node:test'
import assert from 'node:assert/strict'
import { vincularEmpleados } from '../src/lib/vinculo'
// Base de datos falsa en memoria con la parte de la API de Supabase que usa el módulo
function fake(tablas: Record<string, any[]>) {
  let n = 0
  return { tablas, from(t: string) {
    const f: ((r: any) => boolean)[] = []; let op = 'select', payload: any = null, single = false
    const b: any = {
      select() { return b }, eq(c: string, v: any) { f.push(r => r[c] === v); return b }, is(c: string, v: any) { f.push(r => (r[c] ?? null) === v); return b },
      not(c: string) { f.push(r => r[c] !== null && r[c] !== undefined); return b }, in(c: string, a: any[]) { f.push(r => a.includes(r[c])); return b },
      insert(p: any) { op = 'insert'; payload = p; return b }, update(p: any) { op = 'update'; payload = p; return b }, single() { single = true; return b },
      then(res: any) {
        const rows = (tablas[t] = tablas[t] || [])
        let out: any = { data: null, error: null }
        if (op === 'select') out.data = rows.filter(r => f.every(x => x(r)))
        else if (op === 'insert') { const nr = { id: t + (++n), ...payload }; rows.push(nr); out.data = single ? nr : [nr] }
        else rows.filter(r => f.every(x => x(r))).forEach(r => Object.assign(r, payload))
        return Promise.resolve(out).then(res)
      } }
    return b
  } }
}
const ctx = (db: any, rol = 'admin') => ({ eid: 'E1', db, admin: db, s: { id: 'adm', rol } })
const base = () => ({
  preda_empleados: [
    { id: 'e1', empresa_id: 'E1', estado: 'activo', usuario_id: null, nombres: 'Ana', apellidos: 'Quispe', email: 'ana@x.com', dni: '1' },
    { id: 'e2', empresa_id: 'E1', estado: 'activo', usuario_id: null, nombres: 'Luis', apellidos: 'Rojas', email: 'luis@x.com', dni: '2' },
    { id: 'e3', empresa_id: 'E1', estado: 'activo', usuario_id: null, nombres: 'Sin', apellidos: 'Correo', email: '', dni: '3' },
    { id: 'e4', empresa_id: 'E1', estado: 'activo', usuario_id: null, nombres: 'Otra', apellidos: 'Empresa', email: 'otra@x.com', dni: '4' },
    { id: 'e5', empresa_id: 'E2', estado: 'activo', usuario_id: null, nombres: 'Ajeno', apellidos: 'Z', email: 'z@x.com', dni: '5' },
  ],
  preda_usuarios: [{ id: 'u1', nombre: 'Ana Q', email: 'ANA@x.com', rol: 'colaborador', empresas: ['E1'], activo: true }, { id: 'u9', nombre: 'Otra', email: 'otra@x.com', rol: 'colaborador', empresas: ['E2'], activo: true }],
  preda_reset_solicitudes: [],
})
test('vincula por correo, crea los que faltan y no mezcla empresas', async () => {
  const db: any = fake(base()); const r = await vincularEmpleados(ctx(db), { crear: true, origin: 'https://x' })
  assert.equal(r.vinculados, 1)                                                  // Ana ↔ usuario existente (sin distinguir mayúsculas)
  assert.equal(r.creados, 1)                                                     // Luis: usuario nuevo
  assert.ok(r.omitidos.some(o => /correo/i.test(o.motivo) && o.empleado.includes('Correo')))      // sin correo
  assert.ok(r.omitidos.some(o => /otra empresa/i.test(o.motivo)))                // correo de otra empresa
  const emp = (id: string) => db.tablas.preda_empleados.find((e: any) => e.id === id)
  assert.equal(emp('e1').usuario_id, 'u1'); assert.ok(emp('e2').usuario_id); assert.equal(emp('e5').usuario_id, null)   // el de la empresa E2 no se toca
  const nu = db.tablas.preda_usuarios.find((u: any) => u.email === 'luis@x.com')
  assert.equal(nu.rol, 'colaborador'); assert.deepEqual(nu.permisos, ['portal:mi']); assert.deepEqual(nu.empresas, ['E1']); assert.ok(nu.password.startsWith('$2'))
  assert.equal(r.enlaces.length, 1); assert.match(r.enlaces[0].link, /^https:\/\/x\/restablecer\?token=[0-9a-f]{64}$/)
  assert.equal(db.tablas.preda_reset_solicitudes.length, 1); assert.equal(db.tablas.preda_reset_solicitudes[0].estado, 'aprobada')
  assert.ok(!JSON.stringify(db.tablas.preda_reset_solicitudes).includes(r.enlaces[0].link.split('=')[1]))   // solo se guarda el hash del token
})
test('quien no es administrador solo vincula, no crea usuarios', async () => {
  const db: any = fake(base()); const r = await vincularEmpleados(ctx(db, 'planillero'), { crear: true, origin: 'https://x' })
  assert.equal(r.vinculados, 1); assert.equal(r.creados, 0); assert.equal(db.tablas.preda_usuarios.length, 2)
})
test('no vincula dos empleados al mismo usuario', async () => {
  const t: any = base(); t.preda_empleados.push({ id: 'e6', empresa_id: 'E1', estado: 'activo', usuario_id: null, nombres: 'Ana', apellidos: 'Doble', email: 'ana@x.com', dni: '6' })
  const db: any = fake(t); const r = await vincularEmpleados(ctx(db), { crear: false, origin: 'https://x', ids: ['e1', 'e6'] })
  assert.equal(r.vinculados, 1); assert.ok(r.omitidos.some(o => /ya está vinculado/i.test(o.motivo)))
})
import { alcanceDe, subordinados } from '../src/lib/rrhh-acceso'
test('alcance de visión: jefe = supervisor por defecto; configurable; subordinados indirectos sin ciclos', () => {
  assert.equal(alcanceDe({ puesto_comercial: 'asesor' }), 'propio'); assert.equal(alcanceDe({ puesto_comercial: 'supervisor' }), 'equipo'); assert.equal(alcanceDe({ puesto_comercial: 'jefe' }), 'equipo')
  assert.equal(alcanceDe({ puesto_comercial: 'jefe', alcance_comisiones: 'todos' }), 'todos'); assert.equal(alcanceDe({ puesto_comercial: 'supervisor', alcance_comisiones: 'propio' }), 'propio')
  const t = [{ id: 'j', supervisor_id: null }, { id: 's1', supervisor_id: 'j' }, { id: 'a1', supervisor_id: 's1' }, { id: 'a2', supervisor_id: 's1' }, { id: 's2', supervisor_id: 'j' }, { id: 'a3', supervisor_id: 's2' }]
  assert.deepEqual(subordinados('s1', t).sort(), ['a1', 'a2']); assert.deepEqual(subordinados('j', t).sort(), ['a1', 'a2', 'a3', 's1', 's2'])
  assert.deepEqual(subordinados('x', [{ id: 'x', supervisor_id: 'y' }, { id: 'y', supervisor_id: 'x' }]), ['y'])
})
