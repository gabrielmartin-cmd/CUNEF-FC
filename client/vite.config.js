// client/vite.config.js — [P2 · Parte C] configuración de Vite (el servidor de desarrollo de React).
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // El plugin de React: entiende JSX y recarga los componentes al guardar sin perder el estado (Fast Refresh).
  plugins: [react()],
  server: {
    // PROXY: en desarrollo hay DOS servidores:
    //   - Vite   en http://localhost:5173 -> sirve React (lo que abres en el navegador)
    //   - Express en http://localhost:3000 -> la API y la base de datos
    // Con el proxy, cuando React pide fetch('/api/players'), Vite reenvía esa petición a Express.
    // Para el navegador todo viene de UN solo origen (5173), así que no hace falta CORS
    // y en api.js las rutas son relativas ('/api/...'), igual que cuando Express servía public/.
    proxy: { '/api': 'http://localhost:3000' },
  },
})
