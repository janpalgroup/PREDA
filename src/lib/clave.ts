// Política de contraseñas (se aplica al CREAR o CAMBIAR una contraseña; las existentes siguen funcionando)
export const MIN_CLAVE = 10
export function validarClave(p: string): string | null {
  p = String(p || '')
  if (p.length < MIN_CLAVE) return `La contraseña debe tener al menos ${MIN_CLAVE} caracteres`
  if (!/[a-z]/.test(p) || !/[A-Z]/.test(p)) return 'Debe combinar mayúsculas y minúsculas'
  if (!/\d/.test(p)) return 'Debe incluir al menos un número'
  if (/^(.)\1+$/.test(p) || /password|contraseña|123456|qwerty|admin123/i.test(p)) return 'La contraseña es demasiado fácil de adivinar'
  return null
}
export function fuerza(p: string): { n: number; t: string } {
  let n = 0; if (p.length >= MIN_CLAVE) n++; if (/[a-z]/.test(p) && /[A-Z]/.test(p)) n++; if (/\d/.test(p)) n++; if (/[^A-Za-z0-9]/.test(p) || p.length >= 14) n++
  return { n, t: ['Muy débil', 'Débil', 'Aceptable', 'Buena', 'Fuerte'][n] }
}
