// Encuestas de clima y de salida (respuestas anónimas por enlace público).
export type Preg = { q: string; t: 'escala' | 'texto' }
export const PREG_CLIMA: Preg[] = [
  { q: 'Me siento orgulloso(a) de trabajar en esta empresa', t: 'escala' }, { q: 'Entiendo claramente qué se espera de mi trabajo', t: 'escala' },
  { q: 'Mi jefe inmediato me trata con respeto y me da retroalimentación útil', t: 'escala' }, { q: 'Tengo las herramientas y recursos para hacer bien mi trabajo', t: 'escala' },
  { q: 'Siento que mi remuneración y beneficios son justos', t: 'escala' }, { q: 'Tengo oportunidades de aprender y crecer aquí', t: 'escala' },
  { q: 'Hay buena comunicación y colaboración entre áreas', t: 'escala' }, { q: 'Recomendaría esta empresa como lugar de trabajo a un amigo', t: 'escala' },
  { q: '¿Qué es lo que más valoras de trabajar aquí?', t: 'texto' }, { q: '¿Qué mejorarías primero?', t: 'texto' }]
export const PREG_SALIDA: Preg[] = [
  { q: 'Mi trabajo correspondió a lo que me ofrecieron al ingresar', t: 'escala' }, { q: 'Recibí buena capacitación y acompañamiento', t: 'escala' },
  { q: 'Mi jefe inmediato me trató con respeto', t: 'escala' }, { q: 'Mi remuneración fue acorde a mis funciones', t: 'escala' },
  { q: 'Recomendaría esta empresa a otras personas', t: 'escala' }, { q: '¿Cuál es el principal motivo de tu salida?', t: 'texto' },
  { q: '¿Qué podríamos haber hecho para que te quedaras?', t: 'texto' }, { q: '¿Algún comentario final?', t: 'texto' }]
export const TIPOS_ENC: Record<string, string> = { clima: 'Clima laboral', salida: 'Entrevista de salida' }
export function validarPreguntas(p: any): Preg[] | null {
  if (!Array.isArray(p) || !p.length || p.length > 30) return null
  const out = p.map((x: any) => ({ q: String(x?.q || '').trim().substring(0, 300), t: x?.t === 'texto' ? 'texto' : 'escala' } as Preg)); return out.every(x => x.q) ? out : null
}
// Respuestas válidas: escala 1–5 o texto corto; devuelve null si no hay ninguna respuesta útil.
export function limpiarRespuestas(preg: Preg[], r: any): (number | string | null)[] | null {
  const a = Array.isArray(r) ? r : []; const out = preg.map((p, i) => p.t === 'escala' ? (Number.isInteger(Number(a[i])) && Number(a[i]) >= 1 && Number(a[i]) <= 5 && a[i] !== null && a[i] !== '' ? Number(a[i]) : null) : (String(a[i] ?? '').trim().substring(0, 2000) || null))
  return out.some(x => x !== null) ? out : null
}
export function resumen(preg: Preg[], resp: any[]) {
  return preg.map((p, i) => { const v = resp.map(r => (r.respuestas || [])[i]).filter(x => x !== null && x !== undefined && x !== '')
    if (p.t === 'escala') { const n = v.map(Number); return { q: p.q, t: p.t, n: n.length, prom: n.length ? Math.round(n.reduce((s, x) => s + x, 0) / n.length * 100) / 100 : null, favorable: n.length ? Math.round(n.filter(x => x >= 4).length / n.length * 100) : null, textos: [] as string[] } }
    return { q: p.q, t: p.t, n: v.length, prom: null, favorable: null, textos: v.map(String) } })
}
