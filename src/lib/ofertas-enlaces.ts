// Búsquedas directas en cada portal de empleo de Perú: abren el portal con el cargo y la ciudad ya aplicados.
// (Los portales no ofrecen API pública gratuita; estos enlaces son la forma confiable y permitida de buscar en ellos.)
const slug = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const q = encodeURIComponent
export type EnlaceBusqueda = { grupo: string; nombre: string; url: string; nota?: string }
export function enlacesBusqueda(cargo: string, ciudad = 'Lima', pais = 'Perú'): EnlaceBusqueda[] {
  const c = cargo.trim(); if (!c) return []
  const cs = slug(c), ci = slug(ciudad || 'Lima'), lugar = `${ciudad || 'Lima'}, ${pais}`
  const g = (cons: string) => 'https://www.google.com/search?q=' + q(cons)
  return [
    { grupo: 'Portales de empleo', nombre: 'Computrabajo', url: `https://pe.computrabajo.com/trabajo-de-${cs}-en-${ci}` },
    { grupo: 'Portales de empleo', nombre: 'Bumeran', url: `https://www.bumeran.com.pe/empleos-busqueda-${cs}.html` },
    { grupo: 'Portales de empleo', nombre: 'Laborum', url: `https://www.laborum.pe/empleos-busqueda-${cs}.html` },
    { grupo: 'Portales de empleo', nombre: 'Indeed', url: `https://pe.indeed.com/jobs?q=${q(c)}&l=${q(ciudad)}` },
    { grupo: 'Portales de empleo', nombre: 'Aptitus', url: g(`site:aptitus.com "${c}" ${ciudad}`), nota: 'vía Google' },
    { grupo: 'Portales de empleo', nombre: 'Google Empleos', url: g(`${c} empleo ${ciudad}`) + '&ibp=htl;jobs' },
    { grupo: 'Portales de empleo', nombre: 'Jooble', url: `https://pe.jooble.org/trabajo-${q(c)}/${q(ciudad)}` },
    { grupo: 'Portales de empleo', nombre: 'Aptitus (directo)', url: `https://aptitus.com/buscar-empleo/${cs}` },
    { grupo: 'Empleo estatal', nombre: 'Talento Perú (SERVIR)', url: 'https://www.gob.pe/talento-peru', nota: 'ofertas y prácticas en el Estado' },
    { grupo: 'Empleo estatal', nombre: 'Talento Perú: buscar cargo', url: g(`site:gob.pe talento-peru "${c}" convocatoria`) },
    { grupo: 'Empleo estatal', nombre: 'Convocatorias de Trabajo', url: 'https://www.convocatoriasdetrabajo.com', nota: 'instituciones del Estado' },
    { grupo: 'Empleo estatal', nombre: 'Convocatorias: buscar cargo', url: g(`site:convocatoriasdetrabajo.com "${c}"`) },
    { grupo: 'Empleo estatal', nombre: 'Portaltrabajos', url: 'https://www.portaltrabajos.pe', nota: 'convocatorias públicas y privadas' },
    { grupo: 'Empleo estatal', nombre: 'Portaltrabajos: buscar cargo', url: g(`site:portaltrabajos.pe "${c}"`) },
    { grupo: 'Empleo estatal', nombre: 'CAS / convocatorias 2026', url: g(`convocatoria CAS 2026 "${c}" ${ciudad}`) },
    { grupo: 'LinkedIn', nombre: 'Empleos (últimos 30 días)', url: `https://www.linkedin.com/jobs/search/?keywords=${q(c)}&location=${q(lugar)}&f_TPR=r2592000&sortBy=DD` },
    { grupo: 'LinkedIn', nombre: 'Publicaciones: hiring', url: `https://www.linkedin.com/search/results/content/?keywords=${q(`hiring "${c}" ${ciudad}`)}&datePosted=%22past-month%22&sortBy=%22date_posted%22`, nota: 'ofertas publicadas como post' },
    { grupo: 'LinkedIn', nombre: 'Publicaciones: estamos buscando', url: `https://www.linkedin.com/search/results/content/?keywords=${q(`"estamos buscando" "${c}" ${ciudad}`)}&datePosted=%22past-month%22&sortBy=%22date_posted%22` },
    { grupo: 'LinkedIn', nombre: 'Publicaciones: se necesita / vacante', url: `https://www.linkedin.com/search/results/content/?keywords=${q(`vacante "${c}" ${ciudad}`)}&datePosted=%22past-month%22&sortBy=%22date_posted%22` },
    { grupo: 'Búsqueda abierta (Google)', nombre: 'Posts de LinkedIn con “hiring”', url: g(`site:linkedin.com/posts (hiring OR "estamos buscando" OR "se busca") "${c}" ${ciudad}`) },
    { grupo: 'Búsqueda abierta (Google)', nombre: 'Facebook / Instagram: se busca', url: g(`("se busca" OR "estamos buscando") "${c}" ${ciudad} (site:facebook.com OR site:instagram.com)`) },
  ]
}
