// components/Footer.jsx — [P2 · Parte C] pie común (antes repetido en los 6 .html de public/).
import { Link } from 'react-router-dom'

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <p className="site-footer__brand">
          <img src="/LogoCunefFC.PNG" alt="" width="40" height="40" />
          <span className="site-footer__name">CUNEF FC</span>
        </p>
        <nav aria-label="Footer">
          <ul className="site-footer__links">
            {/* Enlace EXTERNO: <a> normal. Enlace INTERNO: <Link> (no recarga la página). */}
            <li><a href="https://www.cunef.edu/politica-de-privacidad/">Privacy Policy</a></li>
            <li><Link to="/">Home</Link></li>
          </ul>
        </nav>
        {/* &copy; también funciona en JSX, pero el carácter © directamente es más legible */}
        <p className="site-footer__legal">© 2026 CUNEF FC. All rights reserved.</p>
      </div>
    </footer>
  )
}
