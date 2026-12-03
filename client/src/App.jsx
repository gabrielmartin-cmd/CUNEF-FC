// App.jsx — [P2 · Parte C] el mapa de la web: qué componente se pinta en cada URL.
//
// Antes (Práctica 1): 6 archivos .html en public/, y cada enlace recargaba la página entera.
// Ahora (React Router): UNA sola página (index.html) y React cambia el contenido según la URL,
// sin recargar. Equivalencias:
//   index.html    -> /          (Home)
//   squad.html    -> /squad     (Squad)
//   Season.html   -> /season    (Season)
//   News.html     -> /news      (News)
//   training.html -> /training  (Training)
//   login.html    -> /login y /signup (Login y Signup: dos formularios, la Parte B pide los dos)
import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import Home from './pages/Home.jsx'
import Squad from './pages/Squad.jsx'
import Season from './pages/Season.jsx'
import News from './pages/News.jsx'
import Training from './pages/Training.jsx'
import Login from './pages/Login.jsx'
import Signup from './pages/Signup.jsx'
import NotFound from './pages/NotFound.jsx'

export default function App() {
  return (
    <Routes>
      {/* Ruta "padre" con Layout: todas las de dentro comparten cabecera y pie (Layout pinta <Outlet />). */}
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="squad" element={<Squad />} />
        <Route path="season" element={<Season />} />
        <Route path="news" element={<News />} />
        <Route path="training" element={<Training />} />
        <Route path="login" element={<Login />} />
        <Route path="signup" element={<Signup />} />
        {/* "*" = cualquier otra URL */}
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
