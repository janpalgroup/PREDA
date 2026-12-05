// Reglas del Muro de comunicaciones (puras, con pruebas).
export const TIPOS_POST = ['comunicado', 'aviso', 'evento', 'felicitacion', 'encuesta', 'otro'] as const
export const REACCIONES = ['👍', '❤️', '👏', '😮', '🎉'] as const
export function videoEmbed(url: string): { embed: string | null; enlace: string } {
  const u = String(url || '').trim(); if (!/^https:\/\//i.test(u)) return { embed: null, enlace: '' }
  let m = /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/|youtube\.com\/embed\/)([\w-]{11})/.exec(u); if (m) return { embed: 'https://www.youtube-nocookie.com/embed/' + m[1], enlace: u }
  m = /vimeo\.com\/(?:video\/)?(\d+)/.exec(u); if (m) return { embed: 'https://player.vimeo.com/video/' + m[1], enlace: u }
  m = /drive\.google\.com\/file\/d\/([\w-]+)/.exec(u); if (m) return { embed: 'https://drive.google.com/file/d/' + m[1] + '/preview', enlace: u }
  return { embed: null, enlace: u }
}
export function normalizarEncuesta(e: any): { pregunta: string; opciones: string[]; multiple: boolean; cierra: string | null } | null {
  if (!e || typeof e !== 'object') return null
  const opciones = (Array.isArray(e.opciones) ? e.opciones : []).map((x: any) => String(x || '').trim().slice(0, 120)).filter(Boolean).slice(0, 10)
  const pregunta = String(e.pregunta || '').trim().slice(0, 200); if (!pregunta || opciones.length < 2) return null
  return { pregunta, opciones, multiple: !!e.multiple, cierra: /^\d{4}-\d{2}-\d{2}$/.test(e.cierra || '') ? e.cierra : null }
}
/** ¿El colaborador debe ver la publicación según su área? (areas vacío/null = todos) */
export function visibleParaArea(areas: any, area: string | null | undefined): boolean {
  const l = (Array.isArray(areas) ? areas : []).map((x: any) => String(x).trim().toLowerCase()).filter(Boolean)
  return !l.length || l.includes(String(area || '').trim().toLowerCase())
}

const sinTilde = (t: any) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
/** Pueden publicar y administrar el muro: administración del sistema, gerencia y el personal de Marketing (por área o cargo). */
export function puedePublicar(rol: string, empleado: { area?: string | null; cargo?: string | null } | null | undefined): boolean {
  if (['admin', 'admin_empresa', 'gerencia'].includes(rol)) return true
  return !!empleado && (/marketing|mercadeo/.test(sinTilde(empleado.area)) || /marketing|mercadeo/.test(sinTilde(empleado.cargo)))
}
