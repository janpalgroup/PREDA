// PDF de un contrato/documento a partir de su texto (títulos y cláusulas en negrita, texto justificado, firmas al final).
export async function pdfDocumento(titulo: string, contenido: string): Promise<Buffer> {
  const PDFDocument = (await import('pdfkit')).default
  const doc = new PDFDocument({ size: 'A4', margins: { top: 62, bottom: 62, left: 70, right: 70 }, info: { Title: titulo }, bufferPages: true })
  const parts: Buffer[] = []; doc.on('data', (d: Buffer) => parts.push(d))
  const fin = new Promise<Buffer>(res => doc.on('end', () => res(Buffer.concat(parts))))
  const W = doc.page.width - 140, lineas = contenido.replace(/\r/g, '').split('\n')
  let primera = true, firmas = false
  for (let i = 0; i < lineas.length; i++) {
    const l = lineas[i]
    if (!l.trim()) { doc.moveDown(0.45); continue }
    if (primera) { primera = false; doc.font('Times-Bold').fontSize(13).text(l.trim(), { align: 'center', width: W }); doc.moveDown(0.3); continue }
    const m = /^(CLÁUSULA [^.—]*(?:—[^.]*)?\.)\s*(.*)$/.exec(l)
    if (m) { doc.font('Times-Bold').fontSize(11).text(m[1], { align: 'left', width: W, continued: !!m[2] }); if (m[2]) doc.font('Times-Roman').text(' ' + m[2], { align: 'justify', width: W }); continue }
    if (/^_{6,}/.test(l.trim())) firmas = true
    if (firmas && /\S\s{3,}\S/.test(l)) { const [a, b] = l.trim().split(/\s{3,}/); const y = doc.y; doc.font('Times-Roman').fontSize(10.5).text(a, 70, y, { width: W / 2 - 10, lineBreak: false }); doc.text(b, 70 + W / 2, y, { width: W / 2 - 10 }); doc.x = 70; continue }
    if (/^_{6,}/.test(l.trim()) || /^(EL EMPLEADOR|EL TRABAJADOR|DNI N°)/.test(l.trim())) { doc.font('Times-Roman').fontSize(10.5).text(l, { align: 'left', width: W }); continue }
    if (/^[A-ZÁÉÍÓÚÑ0-9 .,:°\-—]{12,}$/.test(l.trim()) && l.trim().length < 90) { doc.font('Times-Bold').fontSize(11).text(l.trim(), { align: 'left', width: W }); continue }
    doc.font('Times-Roman').fontSize(11).text(l, { align: 'justify', width: W, lineGap: 1.5 })
  }
  const n = doc.bufferedPageRange().count
  for (let p = 0; p < n; p++) { doc.switchToPage(p); doc.page.margins.bottom = 0; doc.font('Times-Roman').fontSize(8.5).fillColor('#666').text(`Página ${p + 1} de ${n}`, 70, doc.page.height - 40, { width: W, align: 'center', lineBreak: false }) }
  doc.end(); return fin
}
