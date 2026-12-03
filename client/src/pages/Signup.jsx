// =====================================================================================
// pages/Signup.jsx — [P2 · Parte C] crear cuenta. Sustituye al segundo formulario de public/login.html.
// =====================================================================================
// En la P1 los dos formularios estaban en la misma página y se escondían con `hidden`. En React cada uno
// tiene su RUTA (/login y /signup): se puede enlazar directamente y el botón "atrás" funciona.
//
// Aquí usamos UN solo useState con un objeto para los 3 campos (en Login usamos uno por campo) y una sola
// función `change` para todos: lee el `name` del input que ha cambiado. Las dos formas son válidas.
//
// Siempre crea un "fan": el rol lo decide el SERVIDOR (Parte B), el formulario ni siquiera lo envía.
// =====================================================================================
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.js'
import { useSubmit } from '../hooks/useSubmit.js'
import Field, { FormMessage } from '../components/Field.jsx'
import AuthIntro, { SignedInNotice } from '../components/AuthIntro.jsx'

export default function Signup() {
  const { user, signup } = useAuth()
  const navigate = useNavigate()
  const { submit, submitting, fieldErrors, formError } = useSubmit()
  const [values, setValues] = useState({ name: '', email: '', password: '' })

  // [e.target.name]: "propiedad calculada" -> actualiza solo el campo que ha cambiado, copiando el resto.
  const change = (e) => setValues((v) => ({ ...v, [e.target.name]: e.target.value }))

  if (user) return <SignedInNotice user={user} />

  return (
    <section className="auth container" aria-labelledby="page-title">
      <form className="form" noValidate onSubmit={(e) => submit(e, {
        request: () => signup(values.name.trim(), values.email.trim(), values.password),
        onSuccess: () => navigate('/', { replace: true }),
      })}>
        <AuthIntro title="Create account" text="Join the CUNEF FC community as a fan." />

        <Field label="Name" name="name" autoComplete="name" required maxLength={100}
          value={values.name} onChange={change} error={fieldErrors.name} />
        {/* Si el email ya existe, el servidor responde 409 y el mensaje sale en el aviso general */}
        <Field label="Email" name="email" type="email" autoComplete="email" required
          value={values.email} onChange={change} error={fieldErrors.email} />
        <Field label="Password" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72}
          hint="At least 8 characters." value={values.password} onChange={change} error={fieldErrors.password} />

        <FormMessage error={formError} />
        <button className="btn--block" type="submit" disabled={submitting}>{submitting ? 'Creating account…' : 'Create account'}</button>
        <p className="form__switch">Already have an account? <Link className="link-button" to="/login">Sign in</Link></p>
      </form>
    </section>
  )
}
