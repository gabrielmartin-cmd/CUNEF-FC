// =====================================================================================
// hooks/useSubmit.js — [P2 · Parte C] HOOK PROPIO: enviar un formulario y mostrar los errores en su campo.
// =====================================================================================
// Sustituye a submitForm() + showFormErrors() de public/js/ui.js. Todos los formularios de la app
// (login, registro, noticias, jugadores, partidos, equipos, sesiones) lo usan igual:
//
//   const { submit, submitting, fieldErrors, formError } = useSubmit()
//   <form noValidate onSubmit={(e) => submit(e, {
//       check:     () => [...],                       // reglas extra del cliente (opcional)
//       request:   () => api.post('/api/news', body), // la petición
//       onSuccess: (saved) => ...,                    // qué hacer si va bien
//   })}>
//   <Field name="title" error={fieldErrors.title} ... />
//   <FormMessage error={formError} />
//
// Pasos:  1) reglas del navegador (required, min, max...) + check()  -> si fallan, NO se envía nada
//         2) request()                                               -> botón desactivado mientras tanto
//         3) si el servidor responde 400 { errors: [{ field, message }] }, cada mensaje va a SU campo
//            (lo pide el enunciado: "400 messages next to their field"); si el campo no está en el
//            formulario (o es un 401/403/409), el mensaje va al aviso general del formulario.
// =====================================================================================
import { useCallback, useState } from 'react'
import { browserErrors } from '../utils/forms.js'

const IDLE = { submitting: false, fieldErrors: {}, formError: '' }

// [{ field, message }] -> { fieldErrors: { title: '...' }, formError: '...' }
function splitErrors(form, errors, fallback) {
  const fieldErrors = {}
  const general = []
  for (const { field, message } of errors) {
    if (field && form.elements.namedItem(field)) {
      fieldErrors[field] = fieldErrors[field] ? `${fieldErrors[field]} ${message}` : message
    } else {
      general.push(message)
    }
  }
  if (!errors.length && fallback) general.push(fallback)
  return { submitting: false, fieldErrors, formError: general.join(' ') }
}

// Lleva el foco al primer campo con error (accesibilidad: el teclado y el lector de pantalla van ahí).
// requestAnimationFrame: espera a que React haya pintado los aria-invalid.
const focusFirstError = (form) => requestAnimationFrame(() => form.querySelector('[aria-invalid="true"]')?.focus())

export function useSubmit() {
  const [state, setState] = useState(IDLE)

  const submit = useCallback(async (event, { check, request, onSuccess }) => {
    event.preventDefault()                      // que el navegador NO recargue la página al enviar
    const form = event.currentTarget

    const local = [...browserErrors(form), ...(check ? check() : [])]
    if (local.length) {
      setState(splitErrors(form, local))
      focusFirstError(form)
      return
    }

    setState({ ...IDLE, submitting: true })
    try {
      const result = await request()
      setState(IDLE)
      await onSuccess?.(result)
    } catch (err) {
      setState(splitErrors(form, err.errors ?? [], err.message))
      focusFirstError(form)
    }
  }, [])

  const reset = useCallback(() => setState(IDLE), [])

  return { ...state, submit, reset }
}
