// context/authContextObject.js — [P2 · Parte C] el objeto del contexto de autenticación, solo.
// Está separado de AuthContext.jsx porque Fast Refresh (la recarga en caliente de Vite al guardar)
// solo funciona si un archivo .jsx exporta ÚNICAMENTE componentes. Lo avisó el linter (oxlint).
//   - AuthContext.jsx       -> el componente <AuthProvider> (guarda el usuario y las funciones)
//   - authContextObject.js  -> el "canal" (createContext) por el que viajan esos datos
//   - hooks/useAuth.js      -> cómo lo lee cualquier componente (useContext)
import { createContext } from 'react'

export const AuthContext = createContext(null)
