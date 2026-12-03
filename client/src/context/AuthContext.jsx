// =====================================================================================
// context/AuthContext.jsx — [P2 · Parte C] quién está conectado, compartido con TODA la app (useContext).
// =====================================================================================
// El problema: la cabecera (nombre + "Log out"), los formularios de login/registro y las páginas que
// esconden botones según el rol necesitan saber quién está conectado. Pasarlo de componente en componente
// con props sería muy pesado ("prop drilling").
//
// La solución de React: un CONTEXTO. <AuthProvider> envuelve la app (ver main.jsx) y cualquier componente
// de dentro lo lee con useAuth() (hooks/useAuth.js, que usa useContext por dentro):
//   const { user, login, logout, hasRole } = useAuth();
//
// Lo que comparte:
//   user      -> { id, name, email, role, playerId } o null si no hay sesión
//   checking  -> true mientras comprueba el token guardado al abrir la página
//   login(email, password), signup(name, email, password), logout()
//   hasRole('admin', 'player') -> true si el usuario tiene uno de esos roles
//
// OJO: esconder botones según el rol es solo COMODIDAD para el usuario. La seguridad de verdad está
// en el servidor (401/403): aunque alguien enseñe el botón con las herramientas del navegador, la API
// le dirá que no.
// =====================================================================================
import { useCallback, useEffect, useMemo, useState } from 'react'
import { AuthContext } from './authContextObject.js'
import { api, tokenStorage, SESSION_EXPIRED_EVENT } from '../api.js'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // Si hay un token guardado, empezamos "comprobando" (aún no sabemos si sigue valiendo).
  const [checking, setChecking] = useState(() => tokenStorage.get() !== null)

  // useEffect con [] = se ejecuta UNA vez, al montar la app (al abrir o recargar la página).
  // Si hay un token de una visita anterior, preguntamos al servidor de quién es (GET /api/auth/me).
  useEffect(() => {
    if (!tokenStorage.get()) return
    let active = true                         // por si el componente desaparece antes de que llegue la respuesta
    api.get('/api/auth/me')
      .then(({ user }) => { if (active) setUser(user) })
      .catch(() => { tokenStorage.clear() })  // token caducado o falso: lo olvidamos
      .finally(() => { if (active) setChecking(false) })
    return () => { active = false }           // "cleanup": se ejecuta si el componente se desmonta
  }, [])

  // Si CUALQUIER petición recibe un 401 (token caducado a mitad de visita), api.js lanza este aviso:
  // cerramos la sesión aquí y la cabecera se actualiza sola.
  useEffect(() => {
    const onExpired = () => setUser(null)
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired)
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired)   // limpiar al desmontar
  }, [])

  // useCallback: guarda la MISMA función entre renderizados (si no, sería una función nueva cada vez
  // y los componentes que la reciben se volverían a pintar sin necesidad).
  const login = useCallback(async (email, password) => {
    const { token, user } = await api.post('/api/auth/login', { email, password })
    tokenStorage.set(token)
    setUser(user)
    return user
  }, [])

  const signup = useCallback(async (name, email, password) => {
    const { token, user } = await api.post('/api/auth/signup', { name, email, password })
    tokenStorage.set(token)                    // el registro ya devuelve el token (Parte B): entra directamente
    setUser(user)
    return user
  }, [])

  // Con JWT el servidor no guarda sesiones: cerrar sesión = olvidar el token en el navegador.
  const logout = useCallback(() => {
    tokenStorage.clear()
    setUser(null)
  }, [])

  const hasRole = useCallback((...roles) => !!user && roles.includes(user.role), [user])

  // useMemo: el objeto { user, login, ... } solo se crea de nuevo cuando cambia alguno de sus valores.
  // Así los componentes que usan el contexto no se repintan en cada render del Provider.
  const value = useMemo(
    () => ({ user, checking, login, signup, logout, hasRole }),
    [user, checking, login, signup, logout, hasRole],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
