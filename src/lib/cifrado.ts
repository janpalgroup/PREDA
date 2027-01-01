import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto'
// Cifrado AES-256-GCM de datos sensibles (salud, discapacidad). Clave: DATA_KEY (recomendado) o, en su defecto, derivada de JWT_SECRET / clave de servicio.
// IMPORTANTE: si cambia DATA_KEY los datos ya cifrados dejan de poder leerse. Guárdela en un lugar seguro.
const SENSIBLES = ['discapacidad', 'condicion_relevante']
const clave = () => createHash('sha256').update(process.env.DATA_KEY || process.env.JWT_SECRET || ('preda:' + (process.env.SUPABASE_SERVICE_ROLE_KEY || ''))).digest()
export function cifrar(t: string): string {
  if (!t || t.startsWith('enc1:')) return t
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', clave(), iv), ct = Buffer.concat([c.update(t, 'utf8'), c.final()])
  return 'enc1:' + Buffer.concat([iv, c.getAuthTag(), ct]).toString('base64')
}
export function descifrar(t: string): string {
  if (typeof t !== 'string' || !t.startsWith('enc1:')) return t
  try { const b = Buffer.from(t.slice(5), 'base64'), d = createDecipheriv('aes-256-gcm', clave(), b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8') } catch { return '' }
}
export const cifrarCampos = (o: any) => { if (!o || typeof o !== 'object' || Array.isArray(o)) return o; const r = { ...o }; SENSIBLES.forEach(k => { if (typeof r[k] === 'string' && r[k]) r[k] = cifrar(r[k]) }); return r }
export const descifrarCampos = (o: any) => { if (!o || typeof o !== 'object' || Array.isArray(o)) return o; const r = { ...o }; SENSIBLES.forEach(k => { if (typeof r[k] === 'string') r[k] = descifrar(r[k]) }); return r }
