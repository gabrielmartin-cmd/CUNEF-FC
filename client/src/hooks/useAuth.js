// hooks/useAuth.js — [P2 · Parte C] atajo para leer el AuthContext desde cualquier componente.
//   const { user, login, logout, hasRole } = useAuth();
//
// Es un HOOK PROPIO (custom hook): una función que empieza por "use" y llama a otros hooks (aquí useContext).
// Ventaja: los componentes no necesitan importar AuthContext ni saber cómo está hecho por dentro.
import { useContext } from 'react'
import { AuthContext } from '../context/authContextObject.js'

export function useAuth() {
  const ctx = useContext(AuthContext)
  // Si alguien usa useAuth() fuera de <AuthProvider>, mejor un error claro que un "cannot read user of null".
  if (!ctx) throw new Error('useAuth() must be used inside <AuthProvider> (see main.jsx)')
  return ctx
}
