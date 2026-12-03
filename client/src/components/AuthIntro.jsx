// components/AuthIntro.jsx — [P2 · Parte C] piezas que comparten Login y Signup.
import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.js'

// Cabecera del formulario (escudo + título). Estas páginas no tienen PageHero, así que el título de la
// pestaña lo ponemos aquí.
export default function AuthIntro({ title, text }) {
  useEffect(() => { document.title = `${title} — CUNEF FC` }, [title])
  return (
    <div className="form__intro">
      <img src="/LogoCunefFC.PNG" alt="" width="64" height="64" />
      <h1 id="page-title" className="text-center">{title}</h1>
      <p>{text}</p>
    </div>
  )
}

// Si ya hay sesión, en vez del formulario se ve este aviso (en la P1: el <p id="already-signed-in">).
export function SignedInNotice({ user }) {
  const { logout } = useAuth()
  return (
    <section className="auth container" aria-labelledby="page-title">
      <h1 id="page-title" className="visually-hidden">Account</h1>
      <p className="notice" role="status">
        You are already signed in as <strong>{user.name}</strong> ({user.role}).{' '}
        <Link to="/">Go to the home page</Link> or{' '}
        <button type="button" className="link-button" onClick={logout}>log out</button>.
      </p>
    </section>
  )
}
