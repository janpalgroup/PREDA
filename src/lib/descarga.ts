'use client'
import { csv } from '@/components/RrhhUi'
// Descargas: TODO en Excel. Los informes de texto ademas bajan en PDF.
export async function informeExcelPdf(nombre: string, titulo: string, texto: string) {
  const filas: any[][] = [[titulo], ...texto.replace(/\r/g, '').split('\n').map(l => [l])]
  await csv(nombre, filas)
  try {
    const r = await fetch('/api/texto-pdf', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ titulo, texto }) })
    if (r.ok) { const a = document.createElement('a'); a.href = URL.createObjectURL(await r.blob()); a.download = nombre.replace(/\.(xlsx|csv|txt)$/i, '') + '.pdf'; setTimeout(() => a.click(), 400) }
  } catch {}
}
