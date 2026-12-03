// =====================================================================================
// pages/Login.jsx — [P2 · Parte C] iniciar sesión. Sustituye a public/login.html + js/login.js (formulario 1).
// =====================================================================================
// - Formulario CONTROLADO: cada <input> tiene value={estado} y onChange={actualiza el estado}. React es
//   quien "sabe" lo que hay escrito (en la P1 lo leíamos del DOM con FormData al enviar).
// - useSubmit (hook propio) hace la validación, la petición y reparte los errores 400 por campo.
// - login() viene del CONTEXTO (useAuth): al acabar, la cabecera cambia sola a "Signed in as ...".
// - useNavigate: cambia de página sin recargar (en la P1: location.href = 'index.html').
// =====================================================================================
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.js'
import { useSubmit } from '../hooks/useSubmit.js'
import Field, { FormMessage } from '../components/Field.jsx'
import AuthIntro, { SignedInNotice } from '../components/AuthIntro.jsx'

export default function Login() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const { submit, submitting, fieldErrors, formError } = useSubmit()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  // Si alguien llegó aquí desde otra página (p. ej. Training le mandó a loguearse), volvemos allí.
  const backTo = location.state?.from ?? '/'

  if (user) return <SignedInNotice user={user} />

  return (
    <section className="auth container" aria-labelledby="page-title">
      <form className="form" noValidate onSubmit={(e) => submit(e, {
        request: () => login(email.trim(), password),
        onSuccess: () => navigate(backTo, { replace: true }),
      })}>
        <AuthIntro title="Sign in" text="Access your CUNEF FC member resources." />

        <Field label="Email" name="email" type="email" autoComplete="email" required
          value={email} onChange={(e) => setEmail(e.target.value)} error={fieldErrors.email} />
        <Field label="Password" name="password" type="password" autoComplete="current-password" required minLength={8}
          value={password} onChange={(e) => setPassword(e.target.value)} error={fieldErrors.password} />

        {/* Un 401 ("Invalid email or password") no es de un campo concreto: va aquí */}
        <FormMessage error={formError} />
        <button className="btn--block" type="submit" disabled={submitting}>{submitting ? 'Signing in…' : 'Sign in'}</button>
        <p className="form__switch">New here? <Link className="link-button" to="/signup">Create an account</Link></p>
      </form>
    </section>
  )
}
