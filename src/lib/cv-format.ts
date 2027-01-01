import { Document, Packer, Paragraph, TextRun, BorderStyle, AlignmentType, LevelFormat } from 'docx'
// Formato profesional único para PDF y Word (mismo contenido, misma estructura, sin repetir información)
export interface CvIn { nombre: string; cargos: string[]; phone: string; email: string; linkedin: string; ubicacion?: string; cvText: string }
type Job = { cargo: string; meta: string; bullets: string[] }
type Sec = { titulo: string; kind: 'resumen' | 'comp' | 'exp' | 'lista'; texto: string[]; jobs: Job[]; items: string[] }
export type CvDoc = { secs: Sec[] }
const BUL = /^([•▸●▪◦·*]\s*|[-–—]\s+)/
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
const limpia = (raw: string) => (raw || '').replace(/\r/g, '').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1').replace(/^#{1,4}\s*/gm, '').replace(/\\n/g, '\n')
function kindDe(t: string): Sec['kind'] | null {
  const u = norm(t)
  if (!u || u.split(' ').length > 5) return null
  if (/^(resumen|perfil profesional|perfil|resumen ejecutivo|resumen profesional|objetivo)/.test(u)) return 'resumen'
  if (/^(competencias|habilidades|aptitudes|skills|palabras clave)/.test(u)) return 'comp'
  if (/^(experiencia|experiencia profesional|experiencia laboral|trayectoria)/.test(u)) return 'exp'
  if (/^(educacion|formacion|formacion academica|estudios|informacion adicional|adicional|otros datos|cursos|certificaciones|idiomas|conocimientos|logros|referencias)/.test(u)) return 'lista'
  return null
}
const esPeriodo = (l: string) => /\|/.test(l) && /(19|20)\d{2}|actualidad|presente/i.test(l)
export function parseCv(texto: string, nombre = ''): CvDoc | null {
  const lines = limpia(texto).split('\n').map(l => l.trim()).filter(Boolean)
  const secs: Sec[] = []; let cur: Sec | null = null
  for (const l of lines) {
    const sinDos = l.replace(/[:：]\s*$/, '')
    const k = !BUL.test(l) ? kindDe(sinDos) : null
    if (k && (sinDos === sinDos.toUpperCase() || l.endsWith(':') || l.length < 45)) { cur = { titulo: sinDos.toUpperCase(), kind: k, texto: [], jobs: [], items: [] }; secs.push(cur); continue }
    if (!cur) continue
    if (cur.kind === 'exp') {
      const esB = BUL.test(l); const t = l.replace(BUL, '').trim()
      const j = cur.jobs[cur.jobs.length - 1]
      if (!esB && !esPeriodo(l)) {
        const sig = lines[lines.indexOf(l) + 1]
        if (sig && esPeriodo(sig) && !BUL.test(sig)) { cur.jobs.push({ cargo: l.toUpperCase(), meta: '', bullets: [] }); continue }
      }
      if (!esB && esPeriodo(l) && j && !j.meta) { j.meta = l; continue }
      if (j) {
        const ult = j.bullets[j.bullets.length - 1]
        // Línea de continuación (texto cortado por el PDF original): se une al punto anterior
        if (!esB && ult !== undefined && (!/[.;:]$/.test(ult) || /^[a-záéíóúñ(]/.test(t))) j.bullets[j.bullets.length - 1] = ult + ' ' + t
        else j.bullets.push(t)
      } else cur.texto.push(t)
    } else if (cur.kind === 'comp') cur.items.push(...l.replace(BUL, '').split(/\s*[·|•]\s*/).map(x => x.trim()).filter(Boolean))
    else if (cur.kind === 'resumen') cur.texto.push(l.replace(BUL, ''))
    else cur.items.push(l.replace(BUL, '').trim())
  }
  if (!secs.some(s => s.kind === 'exp' && s.jobs.length)) return null
  // Sin repetir información
  const vistoComp = new Set<string>()
  for (const s of secs) {
    if (s.kind === 'comp') s.items = s.items.filter(x => { const n = norm(x); if (!n || vistoComp.has(n)) return false; vistoComp.add(n); return true })
    if (s.kind === 'exp') for (const j of s.jobs) { const v = new Set<string>(); j.bullets = j.bullets.filter(b => { const n = norm(b); if (!n || v.has(n)) return false; v.add(n); return true }) }
  }
  const vistoLista = new Set<string>()
  for (const s of secs) if (s.kind === 'lista') s.items = s.items.filter(x => { const n = norm(x); if (!n || vistoLista.has(n) || vistoComp.has(n)) return false; vistoLista.add(n); return true })
  return { secs: secs.filter(s => s.texto.length || s.jobs.length || s.items.length) }
}
const AZUL = '1F3A7A'
const cabecera = (d: CvIn) => ({
  nombre: (d.nombre || '').toUpperCase(),
  titulos: (d.cargos || []).filter(Boolean).map(c => c.toUpperCase()).join(' | '),
  contacto: [d.phone, d.email, d.linkedin, d.ubicacion].filter(Boolean).join('  ·  '),
})
export async function pdfFormateado(d: CvIn, doc0: CvDoc): Promise<Buffer> {
  const PDFDocument = (await import('pdfkit')).default
  return new Promise((resolve, reject) => {
    const M = 46
    const pdf = new PDFDocument({ size: 'LETTER', margins: { top: 40, bottom: 44, left: M, right: M } })
    const ch: Buffer[] = []; pdf.on('data', (c: Buffer) => ch.push(c)); pdf.on('end', () => resolve(Buffer.concat(ch))); pdf.on('error', reject)
    const W = pdf.page.width - 2 * M, B = pdf.page.height - 44
    const asegura = (h: number) => { if (pdf.y + h > B) pdf.addPage() }
    const h = cabecera(d)
    pdf.font('Times-Bold').fontSize(20).fillColor('#' + AZUL).text(h.nombre, M, pdf.y, { width: W, align: 'center' })
    if (h.titulos) pdf.moveDown(0.15).font('Times-Bold').fontSize(10.5).fillColor('#000').text(h.titulos, M, pdf.y, { width: W, align: 'center' })
    if (h.contacto) pdf.moveDown(0.2).font('Times-Roman').fontSize(8.5).fillColor('#555').text(h.contacto, M, pdf.y, { width: W, align: 'center' })
    pdf.moveDown(0.5)
    const para = (t: string, ind = 0, gap = 2.5) => { pdf.font('Times-Roman').fontSize(10.5).fillColor('#000').text(t, M + ind, pdf.y, { width: W - ind, align: 'justify', lineGap: 1.2 }); pdf.moveDown(gap / 10) }
    const alto = (t: string, ind: number) => { pdf.font('Times-Roman').fontSize(10.5); return pdf.heightOfString(t, { width: W - ind, lineGap: 1.2 }) }
    const bullet = (t: string) => { const ind = 26; asegura(alto(t, ind) + 4); const y = pdf.y; pdf.circle(M + 14, y + 5.2, 1.8).fillColor('#000').fill(); para(t, ind, 3) }
    for (const s of doc0.secs) {
      asegura(70)
      pdf.moveDown(0.3)
      pdf.font('Times-Bold').fontSize(11.5).fillColor('#' + AZUL).text(s.titulo, M, pdf.y, { width: W })
      const y = pdf.y + 1; pdf.moveTo(M, y).lineTo(M + W, y).lineWidth(0.8).strokeColor('#' + AZUL).stroke(); pdf.y = y + 5
      if (s.kind === 'resumen') para(s.texto.join(' '))
      else if (s.kind === 'comp') para(s.items.join('  ·  '))
      else if (s.kind === 'exp') {
        for (const j of s.jobs) {
          asegura(34 + (j.bullets[0] ? alto(j.bullets[0], 26) : 0))
          pdf.font('Times-Bold').fontSize(10.5).fillColor('#000').text(j.cargo, M, pdf.y, { width: W })
          if (j.meta) pdf.font('Times-Roman').fontSize(10.5).text(j.meta, M, pdf.y, { width: W })
          pdf.moveDown(0.2)
          j.bullets.forEach(bullet); pdf.moveDown(0.25)
        }
      } else s.items.forEach(bullet)
    }
    pdf.end()
  })
}
export async function docxFormateado(d: CvIn, doc0: CvDoc): Promise<Buffer> {
  const F = 'Times New Roman'
  const ch: Paragraph[] = []
  const h = cabecera(d)
  ch.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 40 }, children: [new TextRun({ text: h.nombre, font: F, size: 40, bold: true, color: AZUL })] }))
  if (h.titulos) ch.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 40 }, children: [new TextRun({ text: h.titulos, font: F, size: 21, bold: true })] }))
  if (h.contacto) ch.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 }, children: [new TextRun({ text: h.contacto, font: F, size: 17, color: '555555' })] }))
  const body = (t: string, extra: any = {}) => new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { after: 50, line: 252 }, ...extra, children: [new TextRun({ text: t, font: F, size: 21 })] })
  const bul = (t: string) => new Paragraph({ alignment: AlignmentType.JUSTIFIED, numbering: { reference: 'vi', level: 0 }, spacing: { after: 50, line: 252 }, children: [new TextRun({ text: t, font: F, size: 21 })] })
  for (const s of doc0.secs) {
    ch.push(new Paragraph({ keepNext: true, spacing: { before: 200, after: 80 }, border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: AZUL, space: 2 } }, children: [new TextRun({ text: s.titulo, font: F, size: 23, bold: true, color: AZUL })] }))
    if (s.kind === 'resumen') ch.push(body(s.texto.join(' ')))
    else if (s.kind === 'comp') ch.push(body(s.items.join('  ·  ')))
    else if (s.kind === 'exp') for (const j of s.jobs) {
      ch.push(new Paragraph({ keepNext: true, spacing: { before: 100, after: 0 }, children: [new TextRun({ text: j.cargo, font: F, size: 21, bold: true })] }))
      if (j.meta) ch.push(new Paragraph({ keepNext: true, spacing: { after: 40 }, children: [new TextRun({ text: j.meta, font: F, size: 21 })] }))
      j.bullets.forEach(b => ch.push(bul(b)))
    } else s.items.forEach(i => ch.push(bul(i)))
  }
  const doc = new Document({
    numbering: { config: [{ reference: 'vi', levels: [{ level: 0, format: LevelFormat.BULLET, text: '●', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } }, run: { size: 14 } } }] }] },
    sections: [{ properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 800, bottom: 800, left: 920, right: 920 } } }, children: ch }],
  })
  return Packer.toBuffer(doc)
}
