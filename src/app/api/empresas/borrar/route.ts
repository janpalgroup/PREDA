import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { getSession } from '@/lib/auth'
import { supabaseAdmin } from '@/lib/supabase'
import { TABLAS_RESPALDO } from '@/lib/respaldo'
import { respaldoLibro } from '@/lib/respaldo-libro'
import { clasificarUsuarios, borrarPorFases } from '@/lib/borrado'
import { invalidarUsuarios } from '@/lib/usuario'
export const dynamic = 'force-dynamic'
export const maxDuration = 60
// Borrado MANUAL y verificado (solo administrador general). modo 'datos' = limpia el personal; modo 'empresa' = elimina todo y la empresa.
const PERSONAL = ['preda_talento', 'preda_encuesta_resp', 'preda_encuestas', 'preda_objetivos', 'preda_capacitaciones', 'preda_presupuesto', 'preda_tareas_ciclo', 'preda_movimientos', 'preda_prestamos', 'preda_bonos_resultados', 'preda_bonos_programados', 'preda_aprobaciones', 'preda_marcaciones', 'preda_asistencia', 'preda_planilla_lineas', 'preda_planillas', 'preda_vacaciones', 'preda_documentos', 'preda_eval360', 'preda_solicitudes', 'preda_com_pagos', 'preda_com_cierres', 'preda_com_ventas', 'preda_empleados']
const TODO = [...new Set([...PERSONAL, ...TABLAS_RESPALDO.filter(t => t !== 'preda_auditoria'), 'preda_sedes', 'preda_reset_solicitudes', 'preda_muro_comentarios', 'preda_muro_reacciones', 'preda_muro_votos', 'preda_muro_lecturas', 'preda_muro_posts', 'preda_muro_conexiones', 'preda_muro_fuentes'])]
const ORDEN_FINAL = ['preda_empleados']   // hijos primero, empleados al final
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s })
// Usuarios que se eliminan junto con los datos: los que NO son administrador y pertenecen solo a esta empresa
// (modo 'datos': los vinculados a empleados de la empresa; modo 'empresa': todos los exclusivos de la empresa).
async function usuariosAQuitar(db: any, eid: string, modo: string) {
  const { data: us } = await db.from('preda_usuarios').select('id,rol,empresas').neq('rol', 'admin')
  const { data: es } = await db.from('preda_empleados').select('usuario_id').eq('empresa_id', eid).not('usuario_id', 'is', null)
  return clasificarUsuarios(us || [], eid, modo === 'empresa' ? 'empresa' : 'datos', new Set((es || []).map((e: any) => e.usuario_id)))
}
export async function POST(req: NextRequest) {
  const s = await getSession(); if (!s || s.rol !== 'admin') return err('No autorizado', 403)
  const b = await req.json().catch(() => ({})), db = supabaseAdmin()
  const modo = b.modo === 'empresa' ? 'empresa' : 'datos'
  const { data: emp } = await db.from('preda_empresas').select('id,nombre').eq('id', String(b.id || '')).maybeSingle()
  if (!emp) return err('Empresa no encontrada', 404)
  const tablas = (modo === 'empresa' ? TODO : PERSONAL).slice().sort((a, c) => (ORDEN_FINAL.includes(a) ? 1 : 0) - (ORDEN_FINAL.includes(c) ? 1 : 0))
  if (b.resumen) {   // vista previa: cuántos registros se borrarían
    const filas: Record<string, number> = {}
    await Promise.all(tablas.map(async t => { const { count, error } = await db.from(t).select('*', { count: 'exact', head: true }).eq('empresa_id', emp.id); if (!error && count) filas[t.replace('preda_', '')] = count }))
    const us = await usuariosAQuitar(db, emp.id, modo); if (us.eliminar.length) filas['usuarios (accesos)'] = us.eliminar.length; if (us.quitarEmpresa.length) filas['usuarios que solo pierden esta empresa'] = us.quitarEmpresa.length
    return NextResponse.json({ empresa: emp.nombre, filas })
  }
  // Doble verificación: nombre exacto + contraseña del administrador
  if (String(b.confirmar || '').trim() !== emp.nombre.trim()) return err('Escriba exactamente el nombre de la empresa para confirmar')
  const { data: yo } = await db.from('preda_usuarios').select('password').eq('id', s.id).maybeSingle()
  if (!yo || !(await bcrypt.compare(String(b.clave || ''), yo.password || ''))) return err('Contraseña incorrecta', 403)
  // Paso 1: respaldo en EXCEL. El navegador lo descarga y solo si salio bien pide el paso 2 (borrado).
  if (b.respaldo) {
    try { const buf = await respaldoLibro(db, { id: emp.id, nombre: emp.nombre }); return new NextResponse(new Uint8Array(buf), { headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' } }) }
    catch (e: any) { return err('No se pudo generar el respaldo en Excel; no se borró nada: ' + e.message, 500) }
  }
  const borradas: Record<string, number> = {}; const fallos: string[] = []
  const uids = await usuariosAQuitar(db, emp.id, modo)   // se calculan ANTES de borrar los empleados
  // Todas las tablas a la vez (rapido: evita cortes por tiempo que dejaban empleados sin borrar)
  await borrarPorFases(db, tablas, emp.id, ORDEN_FINAL, (t, count, error) => {
    if (error) { if (!/does not exist|schema cache|relation/i.test(error.message)) fallos.push(t + ': ' + error.message) } else if (count) borradas[t.replace('preda_', '')] = count
  })
  if (uids.eliminar.length) {
    const { error } = await db.from('preda_usuarios').delete().in('id', uids.eliminar)
    if (error) fallos.push('usuarios: ' + error.message); else borradas['usuarios'] = uids.eliminar.length
  }
  if (uids.quitarEmpresa.length) {
    const { data: us2 } = await db.from('preda_usuarios').select('id,empresas').in('id', uids.quitarEmpresa)
    for (const u of us2 || []) await db.from('preda_usuarios').update({ empresas: (u.empresas || []).filter((x: string) => x !== emp.id) }).eq('id', u.id)
    borradas['usuarios sin acceso a esta empresa'] = uids.quitarEmpresa.length
  }
  // Verificacion: lo que sigue existiendo se informa (nunca se da por borrado sin comprobar)
  await Promise.all(tablas.map(async t => { const { count, error } = await db.from(t).select('*', { count: 'exact', head: true }).eq('empresa_id', emp.id); if (!error && count) fallos.push('Quedan ' + count + ' registro(s) en ' + t.replace('preda_', '')) }))
  // Selfies de marcación (almacenamiento privado)
  try { let n = 0; const dir = await db.storage.from('preda-marcaciones').list(emp.id, { limit: 1000 })
    for (const d of dir.data || []) { const f = await db.storage.from('preda-marcaciones').list(emp.id + '/' + d.name, { limit: 1000 }); const rutas = (f.data || []).map((x: any) => emp.id + '/' + d.name + '/' + x.name); if (rutas.length) { await db.storage.from('preda-marcaciones').remove(rutas); n += rutas.length } }
    if (n) borradas['selfies'] = n } catch {}
  try { invalidarUsuarios() } catch {}
  if (modo === 'empresa' && !fallos.length) {
    const { data: us } = await db.from('preda_usuarios').select('id,empresas').neq('rol', 'admin')
    for (const u of us || []) if (Array.isArray(u.empresas) && u.empresas.includes(emp.id)) await db.from('preda_usuarios').update({ empresas: u.empresas.filter((x: string) => x !== emp.id) }).eq('id', u.id)
    const { error } = await db.from('preda_empresas').delete().eq('id', emp.id); if (error) fallos.push('empresa: ' + error.message)
    try { invalidarUsuarios() } catch {}
  }
  try { await db.from('preda_auditoria').insert({ empresa_id: modo === 'empresa' ? null : emp.id, usuario_id: s.id, accion: modo === 'empresa' ? 'eliminar_empresa' : 'limpiar_personal', entidad: 'empresa', entidad_id: emp.id, detalle: { empresa: emp.nombre, borradas } }) } catch {}
  return NextResponse.json({ ok: !fallos.length, borradas, fallos, })
}
