// components/PageHero.jsx — [P2 · Parte C] la franja de título de cada página.
// En public/ cada .html repetía este <section class="page-hero">; ahora es un componente con PROPS:
//   <PageHero eyebrow="Club news" title="Latest news" lead="Match updates, injuries…" />
// Las props son los "parámetros" de un componente: cambian el contenido, la estructura es la misma.
// También pone el título de la pestaña del navegador (antes cada .html tenía su propio <title>).
import { useEffect } from 'react'

export default function PageHero({ eyebrow, title, lead, children }) {
  useEffect(() => {
    document.title = `${title} — CUNEF FC`
  }, [title])

  return (
    <section className="page-hero" aria-labelledby="page-title">
      <div className="container page-hero__inner">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 id="page-title">{title}</h1>
        {lead && <p className="page-hero__lead">{lead}</p>}
        {/* children = lo que se escriba ENTRE <PageHero> y </PageHero> (p. ej. botones) */}
        {children}
      </div>
    </section>
  )
}
