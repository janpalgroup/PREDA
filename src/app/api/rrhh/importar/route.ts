import { NextRequest, NextResponse } from 'next/server'
import { getCtx, esCtx } from '@/lib/alcance'
import { usuarioActual } from '@/lib/usuario'
import { efectivos } from '@/lib/permisos'
import { vincularEmpleados } from '@/lib/vinculo'
import { auditar } from '@/lib/auditoria'
import { groqChat, getGroqKey } from '@/lib/groq'
import { CAMPOS, CLAVES, mapaHeuristico, normalizarFila } from '@/lib/importar-empleados'
export const dynamic = 'force-dynamic'
export const maxDuration = 60
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s })
// Carga masiva de empleados. 1) "mapear": detecta a qué campo corresponde cada columna (heurística + IA Groq).
// 2) "validar": normaliza y muestra qué se creará. 3) "importar": crea los empleados de la empresa activa (sin duplicar DNI).
export async function POST(req: NextRequest) {
  const c = await getCtx(); if (!esCtx(c)) return c
  const u = await usuarioActual(c.admin, c.s.id); if (!efectivos(u?.rol || c.s.rol, u?.permisos).includes('rrhh:empleados')) return err('Sin permiso para Empleados', 403)
  const b = await req.json().catch(() => ({}))
  if (b.accion === 'mapear') {
    const headers: string[] = (b.headers || []).map((h: any) => String(h ?? '').slice(0, 80)), filas: any[][] = (b.filas || []).slice(0, 30)
    if (!headers.length) return err('La hoja no tiene encabezados')
    const heur = mapaHeuristico(headers, filas)
    let ia: Record<string, string | null> = {}, usoIA = false, aviso = ''
    try {
      const key = await getGroqKey()
      if (key.startsWith('gsk_')) {
        const muestra = headers.map((h, i) => ({ i, columna: h, ejemplos: filas.slice(0, 6).map(f => String(f[i] ?? '').slice(0, 40)).filter(Boolean) }))
        const sistema = 'Eres un analista de RR.HH. de Perú. Asigna cada columna de una hoja de empleados a UN campo del catálogo, mirando el NOMBRE y los EJEMPLOS de la columna. Responde SOLO un JSON {"<i>":"<campo>"|null}. Un campo no puede repetirse. Usa null si la columna no corresponde a ningún campo.'
        const cat = CAMPOS.map(x => x.k + ' = ' + x.l).join('\n')
        const txt = await groqChat([{ role: 'system', content: sistema }, { role: 'user', content: 'CATÁLOGO:\n' + cat + '\n\nCOLUMNAS:\n' + JSON.stringify(muestra) }], 1500, key)
        const m = txt.match(/\{[\s\S]*\}/); if (m) { const j = JSON.parse(m[0]); const usados = new Set<string>(); headers.forEach((h, i) => { const v = j[String(i)]; if (typeof v === 'string' && CLAVES.includes(v) && !usados.has(v)) { ia[h + '#' + i] = v; usados.add(v) } }); usoIA = true }
      } else aviso = 'Groq no está configurada: se usó la detección automática básica.'
    } catch (e: any) { aviso = 'La IA no respondió (' + String(e.message || e).slice(0, 80) + '): se usó la detección automática básica.' }
    const mapa = headers.map((h, i) => { const k = h + '#' + i; return { indice: i, columna: h, campo: ia[k] ?? heur[k] ?? null, origen: ia[k] ? 'ia' : heur[k] ? 'auto' : null } })
    // un campo no puede quedar en dos columnas
    const vistos = new Set<string>(); mapa.forEach(x => { if (x.campo) { if (vistos.has(x.campo)) { x.campo = null; x.origen = null } else vistos.add(x.campo) } })
    return NextResponse.json({ mapa, usoIA, aviso })
  }
  if (b.accion === 'validar' || b.accion === 'importar') {
    const filas: any[] = Array.isArray(b.filas) ? b.filas.slice(0, 2000) : []; if (!filas.length) return err('No hay filas para procesar')
    const { data: ex } = await c.db.from('preda_empleados').select('dni').eq('empresa_id', c.eid); const enBD = new Set((ex || []).map((x: any) => String(x.dni || '')))
    const visto = new Set<string>(); const res = filas.map((raw, n) => {
      const r = normalizarFila(raw.campos || raw); let estado: 'ok' | 'error' | 'duplicado' = r.errores.length ? 'error' : 'ok'; const dni = String(r.fila.dni || '')
      if (estado === 'ok' && dni) { if (enBD.has(dni)) { estado = 'duplicado'; r.avisos.push('Ya existe un empleado con este DNI en la empresa: se omite') } else if (visto.has(dni)) { estado = 'duplicado'; r.avisos.push('DNI repetido dentro del archivo: se omite') } else visto.add(dni) }
      const extra = raw.extra && typeof raw.extra === 'object' ? Object.fromEntries(Object.entries(raw.extra).slice(0, 30).map(([k, v]) => [String(k).slice(0, 60), String(v ?? '').slice(0, 200)])) : null
      return { fila: n + 1, estado, errores: r.errores, avisos: r.avisos, datos: r.fila, extra }
    })
    if (b.accion === 'validar') return NextResponse.json({ resumen: { total: res.length, ok: res.filter(x => x.estado === 'ok').length, errores: res.filter(x => x.estado === 'error').length, duplicados: res.filter(x => x.estado === 'duplicado').length }, filas: res.slice(0, 300).map(x => ({ fila: x.fila, estado: x.estado, errores: x.errores, avisos: x.avisos, nombre: (x.datos.apellidos || '') + ', ' + (x.datos.nombres || ''), dni: x.datos.dni, cargo: x.datos.cargo, ingreso: x.datos.fecha_ingreso, sueldo: x.datos.sueldo_basico, pension: x.datos.pension + (x.datos.afp ? ' · ' + x.datos.afp : '') })) })
    const nuevos = res.filter(x => x.estado === 'ok').map(x => ({ ...x.datos, empresa_id: c.eid, estado: 'activo', datos_extra: x.extra && Object.keys(x.extra).length ? { importado: x.extra } : {} }))
    let creados = 0; const fallidos: string[] = []
    for (let i = 0; i < nuevos.length; i += 100) { const lote = nuevos.slice(i, i + 100); const { error } = await c.db.from('preda_empleados').insert(lote); if (error) { for (const f of lote) { const { error: e2 } = await c.db.from('preda_empleados').insert(f); if (e2) fallidos.push((f.apellidos || '') + ' ' + (f.nombres || '') + ': ' + e2.message); else creados++ } } else creados += lote.length }
    await auditar(c.db, c.s, 'rrhh_carga_masiva', 'empleado', null, { creados, omitidos: res.length - nuevos.length, fallidos: fallidos.length })
    let accesos: any = null
    if (b.vincular_usuarios && creados) { try { accesos = await vincularEmpleados(c, { crear: !!b.crear_usuarios, origin: new URL(req.url).origin, dnis: nuevos.map((x: any) => x.dni).filter(Boolean) }) } catch (e: any) { accesos = { error: e.message } } }
    return NextResponse.json({ creados, omitidos: res.filter(x => x.estado !== 'ok').length, fallidos, accesos })
  }
  return err('Acción inválida')
}
