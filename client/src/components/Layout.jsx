// components/Layout.jsx — [P2 · Parte C] el "marco" de todas las páginas: cabecera + contenido + pie.
// <Outlet /> es el hueco donde React Router pinta la página de la URL actual (Home, Squad...).
// Así Header y Footer se escriben UNA vez (en public/ estaban copiados en los 6 archivos .html).
import { Outlet } from 'react-router-dom'
import Header from './Header.jsx'
import Footer from './Footer.jsx'

export default function Layout() {
  return (
    <>
      {/* <> </> es un "Fragment": agrupa varios elementos sin añadir un <div> extra a la página */}
      <a className="skip-link" href="#main">Skip to main content</a>
      <Header />
      <main id="main">
        <Outlet />
      </main>
      <Footer />
    </>
  )
}
