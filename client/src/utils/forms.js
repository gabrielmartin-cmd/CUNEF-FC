// utils/forms.js — [P2 · Parte C] validación en el navegador ANTES de enviar un formulario.
//
// Igual que checkForm() de public/js/ui.js (Práctica 1): las reglas están en los atributos del HTML
// (required, min, max, minLength, type="email"), que tienen los MISMOS valores que el validador del
// servidor. Aquí solo las leemos y devolvemos el MISMO formato que la API: [{ field, message }].
// Así los errores del navegador y los del servidor (400) se pintan igual, debajo de su campo.
//
// Usamos la "Constraint Validation API" del navegador: cada <input> tiene un objeto `validity` que dice
// qué regla falla (valueMissing, rangeOverflow...). No usamos su `validationMessage` porque sale en el
// idioma del navegador (en español en vuestro ordenador) y la web está en inglés.

function labelOf(form, input) {
  return form.querySelector(`label[for="${input.id}"]`)?.textContent || input.name
}

function messageFor(form, input) {
  const label = labelOf(form, input)
  const v = input.validity
  if (v.valueMissing) return `${label} is required`
  if (v.badInput || v.stepMismatch) return `${label} must be a whole number`
  if (v.rangeUnderflow) return `${label} must be at least ${input.min}`
  if (v.rangeOverflow) return `${label} must be at most ${input.max}`
  if (v.tooShort) return `${label} must have at least ${input.minLength} characters`
  if (v.tooLong) return `${label} must have at most ${input.maxLength} characters`
  if (v.typeMismatch) return `Enter a valid ${input.type}`
  return input.validationMessage
}

// form = el elemento <form> (event.currentTarget en el onSubmit).
export function browserErrors(form) {
  const errors = []
  for (const input of form.elements) {
    if (!input.name || input.disabled || !input.willValidate) continue
    if (!input.validity.valid) errors.push({ field: input.name, message: messageFor(form, input) })
  }
  return errors
}
