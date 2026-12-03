// main.jsx — [P2 · Parte C] punto de entrada de React: monta <App /> dentro de <div id="root"> (index.html).
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext.jsx'
import App from './App.jsx'

// La MISMA hoja de estilos de la Práctica 1 (copiada de public/Styles.css). El enunciado pide conservarla
// e importarla aquí: Vite la mete en la página. Por eso los componentes usan las mismas clases
// (className="site-header", "card", "btn"...) que tenía el HTML.
import './Styles.css'

createRoot(document.getElementById('root')).render(
  // StrictMode: solo en desarrollo, React ejecuta algunas cosas DOS veces (p. ej. los useEffect) para
  // ayudarnos a encontrar errores. Si ves dos peticiones iguales en la consola del navegador, es por esto.
  <StrictMode>
    {/* BrowserRouter: permite tener varias "páginas" (/squad, /news...) sin recargar el navegador. */}
    <BrowserRouter>
      {/* AuthProvider: comparte el usuario conectado con TODOS los componentes (useContext). Ver context/AuthContext.jsx */}
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
