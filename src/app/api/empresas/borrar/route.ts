import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { getSession } from '@/lib/auth'
import { supabaseAdmin } from '@/lib/supabase'
import { reunirRespaldo, TABLAS_RESPALDO } from '@/lib/respaldo'
import { invalidarUsuarios } from '@/lib/usuario'
export const dynamic = 'force-dynamic'
export const maxDuration = 60
// Borrado MANUAL y verificado (solo administrador general). modo 'datos' = limpia el personal; modo 'empresa' = elimina todo y la empresa.
const PERSONAL = ['preda_aprobaciones', 'preda_marcaciones', 'preda_asistencia', 'preda_planilla_lineas', 'preda_planillas', 'preda_vacaciones', 'preda_documentos', 'preda_eval360', 'preda_solicitudes', 'preda_com_pagos', 'preda_com_cierres', 'preda_com_ventas', 'preda_empleados']
const TODO = [...new Set([...PERSONAL, ...TABLAS_RESPALDO.filter(t => t !== 'preda_auditoria'), 'preda_sedes', 'preda_reset_solicitudes'])]
const ORDEN_FINAL = ['preda_empleados']   // hijos primero, empleados al final
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s })
export async function POST(req: NextRequest) {
  const s = await getSession(); if (!s || s.rol !== 'admin') return err('No autorizado', 403)
  const b = await req.json().catch(() => ({})), db = supabaseAdmin()
  const modo = b.modo === 'empresa' ? 'empresa' : 'datos'
  const { data: emp } = await db.from('preda_empresas').select('id,nombre').eq('id', String(b.id || '')).maybeSingle()
  if (!emp) return err('Empresa no encontrada', 404)
  const tablas = (modo === 'empresa' ? TODO : PERSONAL).slice().sort((a, c) => (ORDEN_FINAL.includes(a) ? 1 : 0) - (ORDEN_FINAL.includes(c) ? 1 : 0))
  if (b.resumen) {   // vista previa: cuántos registros se borrarían
    const filas: Record<string, number> = {}
    for (const t of tablas) { const { count, error } = await db.from(t).select('*', { count: 'exact', head: true }).eq('empresa_id', emp.id); if (!error && count) filas[t.replace('preda_', '')] = count }
    return NextResponse.json({ empresa: emp.nombre, filas })
  }
  // Doble verificación: nombre exacto + contraseña del administrador
  if (String(b.confirmar || '').trim() !== emp.nombre.trim()) return err('Escriba exactamente el nombre de la empresa para confirmar')
  const { data: yo } = await db.from('preda_usuarios').select('password').eq('id', s.id).maybeSingle()
  if (!yo || !(await bcrypt.compare(String(b.clave || ''), yo.password || ''))) return err('Contraseña incorrecta', 403)
  const respaldo = await reunirRespaldo(db, emp.id)   // se devuelve al navegador antes de borrar
  const borradas: Record<string, number> = {}; const fallos: string[] = []
  for (const t of tablas) {
    const { count, error } = await db.from(t).delete({ count: 'exact' }).eq('empresa_id', emp.id)
    if (error) { if (!/does not exist|schema cache|relation/i.test(error.message)) fallos.push(t + ': ' + error.message) } else if (count) borradas[t.replace('preda_', '')] = count
  }
  // Selfies de marcación (almacenamiento privado)
  try { let n = 0; const dir = await db.storage.from('preda-marcaciones').list(emp.id, { limit: 1000 })
    for (const d of dir.data || []) { const f = await db.storage.from('preda-marcaciones').list(emp.id + '/' + d.name, { limit: 1000 }); const rutas = (f.data || []).map((x: any) => emp.id + '/' + d.name + '/' + x.name); if (rutas.length) { await db.storage.from('preda-marcaciones').remove(rutas); n += rutas.length } }
    if (n) borradas['selfies'] = n } catch {}
  if (modo === 'empresa' && !fallos.length) {
    const { data: us } = await db.from('preda_usuarios').select('id,empresas').neq('rol', 'admin')
    for (const u of us || []) if (Array.isArray(u.empresas) && u.empresas.includes(emp.id)) await db.from('preda_usuarios').update({ empresas: u.empresas.filter((x: string) => x !== emp.id) }).eq('id', u.id)
    const { error } = await db.from('preda_empresas').delete().eq('id', emp.id); if (error) fallos.push('empresa: ' + error.message)
    try { invalidarUsuarios() } catch {}
  }
  try { await db.from('preda_auditoria').insert({ empresa_id: modo === 'empresa' ? null : emp.id, usuario_id: s.id, accion: modo === 'empresa' ? 'eliminar_empresa' : 'limpiar_personal', entidad: 'empresa', entidad_id: emp.id, detalle: { empresa: emp.nombre, borradas } }) } catch {}
  return NextResponse.json({ ok: !fallos.length, borradas, fallos, respaldo: { exportado: new Date().toISOString(), empresa: emp.nombre, ...respaldo } })
}
