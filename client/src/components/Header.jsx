// components/Header.jsx — [P2 · Parte C] la cabecera común (antes copiada en los 6 .html de public/).
//
// Cambios respecto al HTML de la Práctica 1:
//   - <a href="squad.html"> -> <NavLink to="/squad">: navega SIN recargar la página (React Router).
//     NavLink además pone aria-current="page" en el enlace de la página actual, que es justo el atributo
//     que ya usaba Styles.css para la barra naranja. Antes lo escribíamos a mano en cada .html.
//   - class -> className (en JSX "class" es una palabra reservada de JavaScript).
//   - El "Login / Log out (nombre)" lo hacía refreshChrome() de ui.js tocando el DOM. Ahora sale del
//     AuthContext: cuando cambia `user`, React vuelve a pintar la cabecera sola.
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.js'

// Los enlaces del menú en un array: el <ul> se genera con .map() en vez de repetir 5 <li> iguales.
const LINKS = [
  { to: '/', label: 'Home', end: true },      // end: "/" solo cuenta como actual si la URL es EXACTAMENTE "/"
  { to: '/squad', label: 'Squad' },
  { to: '/season', label: 'Season' },
  { to: '/news', label: 'News' },
  { to: '/training', label: 'Training' },
]

export default function Header() {
  const { user, checking, logout } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    navigate('/')            // vuelve a la portada, como hacía la web antigua
  }

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Link className="brand" to="/">
          {/* En JSX TODAS las etiquetas se cierran: <img ... /> */}
          <img className="brand__logo" src="/LogoCunefFC.PNG" alt="" width="56" height="56" />
          <span className="brand__name">CUNEF FC</span>
        </Link>
        <nav className="site-nav" aria-label="Main">
          <ul className="site-nav__list">
            {/* key: React necesita un identificador único en cada elemento de una lista generada con map */}
            {LINKS.map((link) => (
              <li key={link.to}>
                <NavLink className="site-nav__link" to={link.to} end={link.end}>{link.label}</NavLink>
              </li>
            ))}
            {/* Estado de sesión VISIBLE (lo pide la Parte B): nombre + rol y botón de logout, o enlace a Login.
                Mientras se comprueba el token guardado no enseñamos nada, para que no parpadee "Login". */}
            {!checking && (user ? (
              <>
                <li className="site-nav__user" aria-live="polite">
                  Signed in as <strong>{user.name}</strong> <span className="site-nav__role">{user.role}</span>
                </li>
                <li>
                  <button type="button" className="site-nav__link site-nav__button" onClick={handleLogout}>Log out</button>
                </li>
              </>
            ) : (
              <li><NavLink className="site-nav__link" to="/login">Login</NavLink></li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  )
}
