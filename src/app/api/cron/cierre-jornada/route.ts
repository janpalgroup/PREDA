import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { cerrarJornadasAbiertas } from '@/lib/cierre-jornada'
import { limpiarSelfies } from '@/lib/limpieza-selfies'
import { sincronizarEmpresa } from '@/lib/muro-redes'
import { generarAutomaticos, sincronizarFuentes } from '@/lib/muro-auto'
import { ahoraLima } from '@/lib/marcacion'
import { registrarFaltasPendientes, diaAnterior } from '@/lib/faltas-auto'
export const dynamic = 'force-dynamic'
export const maxDuration = 60
// Tareas diarias: borra selfies > 60 días y cierre automático diario (00:30 hora Lima): marca la salida de quienes olvidaron marcarla. Vercel Cron (vercel.json).
export async function GET(req: NextRequest) {
  const sec = process.env.CRON_SECRET
  if (!sec || req.headers.get('authorization') !== 'Bearer ' + sec) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  const db = supabaseAdmin(); const { data: emps } = await db.from('preda_empresas').select('id')
  let cerradas = 0; for (const e of emps || []) cerradas += await cerrarJornadasAbiertas(db, e.id)
  let faltas = 0; try { const h = ahoraLima().fecha; for (const e of emps || []) for (const n of [1, 2]) faltas += await registrarFaltasPendientes(db, e.id, diaAnterior(h, n)) } catch {}   // quien no marcó: falta pendiente de confirmar
  let selfies = { borradas: 0, errores: 0 }; try { selfies = await limpiarSelfies(db) } catch {}   // selfies de más de 60 días (conserva ubicación y datos)
  let redes = 0; try { for (const e of emps || []) redes += (await sincronizarEmpresa(db, e.id)).reduce((a, x) => a + x.nuevas, 0) } catch {}   // importa publicaciones de redes (borrador o publicado según cada conexión)
  let autos = 0; try { const hoy = ahoraLima().fecha; for (const e of emps || []) { autos += await generarAutomaticos(db, e.id, hoy); await sincronizarFuentes(db, e.id) } } catch {}   // cumpleaños, aniversarios, bienvenidas, frase del día y noticias RSS
  return NextResponse.json({ cerradas, faltas, selfies, redes, autos })
}
