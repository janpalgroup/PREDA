// Borra las selfies de marcación con más de N días para liberar almacenamiento.
// Se conservan SIEMPRE la marcación, la hora, la ubicación (lat/lng/sede/distancia) y demás datos: solo se elimina el archivo de la foto.
export const DIAS_SELFIE = 60
export function fechaCorte(hoy: Date, dias = DIAS_SELFIE): string { const d = new Date(hoy.getTime() - dias * 86400000); return d.toISOString().substring(0, 10) }
export async function limpiarSelfies(db: any, hoy = new Date(), maxLotes = 6): Promise<{ borradas: number; errores: number }> {
  const corte = fechaCorte(hoy); let borradas = 0, errores = 0
  for (let i = 0; i < maxLotes; i++) {
    const { data } = await db.from('preda_marcaciones').select('id,foto_path').not('foto_path', 'is', null).lt('fecha', corte).limit(200)
    if (!data?.length) break
    const rutas = data.map((m: any) => m.foto_path as string)
    const { error } = await db.storage.from('preda-marcaciones').remove(rutas)
    if (error) { errores += data.length; break }   // si falla el almacenamiento no se pierde la referencia: se reintenta mañana
    await db.from('preda_marcaciones').update({ foto_path: null }).in('id', data.map((m: any) => m.id)); borradas += data.length
    if (data.length < 200) break
  }
  return { borradas, errores }
}
