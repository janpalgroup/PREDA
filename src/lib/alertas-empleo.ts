// Selección y redacción del correo de alertas de empleo (lógica pura, testeable).
export function seleccionarNuevas(ofertas: any[], yaEnviados: string[], minCompat: number, tope = 10) {
  const vistos = new Set(yaEnviados)
  return ofertas.filter(o => o?.link_postular && !vistos.has(o.link_postular) && (o.compatibilidad || 0) >= minCompat && o.zona !== 'otra')
    .sort((a, b) => (b.compatibilidad || 0) - (a.compatibilidad || 0) || (a.dias_publicado ?? 999) - (b.dias_publicado ?? 999)).slice(0, tope)
}
const esc = (s: any) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as any)[c])
export function armarCorreoAlerta(ofertas: any[], urlBaja: string) {
  const filas = ofertas.map(o => `<div style="border:1px solid #e3e6ee;border-radius:8px;padding:10px;margin-bottom:8px"><div style="font-weight:700">${esc(o.titulo)}</div><div style="font-size:13px;color:#555">${esc(o.empresa || 'Empresa no indicada')}${o.ubicacion ? ' · ' + esc(o.ubicacion) : ''} · ${esc(o.plataforma)}</div><div style="font-size:12px;color:#555;margin:4px 0">Compatibilidad <b>${o.compatibilidad}%</b>${o.dias_publicado != null ? ' · publicada hace ' + o.dias_publicado + ' día(s)' : ''}${o.zona === 'zona' ? ' · en su zona' : ''}</div><a href="${esc(o.link_postular)}" style="color:#2b4fd8;font-weight:700">Ver y postular →</a></div>`).join('')
  return filas + '<p style="font-size:12px;color:#777">Estas convocatorias se eligieron según su CV mejorado. Postule pronto: las más recientes tienen más posibilidad de entrevista.' + (urlBaja ? ` <a href="${esc(urlBaja)}">Dejar de recibir alertas</a>` : '') + '</p>'
}
