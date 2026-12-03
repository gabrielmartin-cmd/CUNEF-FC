// pages/NotFound.jsx — [P2 · Parte C] cualquier URL que no sea una de nuestras páginas (p. ej. /nope).
// Antes lo resolvía Express con su 404 en JSON; ahora las URL de las páginas las decide React Router.
import { Link } from 'react-router-dom'
import PageHero from '../components/PageHero.jsx'

export default function NotFound() {
  return (
    <PageHero eyebrow="Error 404" title="Page not found" lead="The page you are looking for does not exist.">
      <p><Link className="btn" to="/">Back to home</Link></p>
    </PageHero>
  )
}
