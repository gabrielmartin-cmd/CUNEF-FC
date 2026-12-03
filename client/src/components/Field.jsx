// =====================================================================================
// components/Field.jsx — [P2 · Parte C] un campo de formulario: etiqueta + control + pista + ERROR.
// =====================================================================================
// En public/ cada campo era este HTML repetido decenas de veces:
//   <div class="field"><label for="x">..</label><input id="x" name="x"><p class="field__error"></p></div>
// y showFormErrors() buscaba el <p> para escribir el mensaje. En React el error es una PROP: si llega,
// se pinta debajo del campo y el campo se marca aria-invalid (el lector de pantalla dice "no válido").
//
//   <Field label="Title" name="title" required maxLength={120} error={fieldErrors.title} />
//   <Field as="select" label="Position" name="position" ...>{opciones}</Field>
//   <Field as="textarea" label="Description" name="description" rows={4} />
//   <Field type="checkbox" label="Injured" name="injured" checked={...} onChange={...} />
//
// El resto de props (value, onChange, min, max, required...) pasan TAL CUAL al <input> (`...rest`).
// =====================================================================================
export default function Field({ label, name, id = name, as: Control = 'input', hint, error, children, className = '', ...rest }) {
  // Ids de la pista y del error, para enlazarlos con aria-describedby (el lector los lee al entrar al campo).
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined

  const control = (
    <Control id={id} name={name} aria-invalid={error ? 'true' : undefined} aria-describedby={describedBy} {...rest}>
      {children}
    </Control>
  )

  // Las casillas van con la etiqueta a la DERECHA (clase field--check de Styles.css).
  if (rest.type === 'checkbox') {
    return (
      <div className={`field field--check ${className}`}>
        {control}
        <label htmlFor={id}>{label}</label>
        {error && <p className="field__error" id={errorId}>{error}</p>}
      </div>
    )
  }

  return (
    <div className={`field ${className}`}>
      <label htmlFor={id}>{label}</label>
      {control}
      {hint && <p className="field__hint" id={hintId}>{hint}</p>}
      {error && <p className="field__error" id={errorId}>{error}</p>}
    </div>
  )
}

// Mensaje general del formulario: errores que no son de un campo (401, 403, 409, sin servidor...)
// o el aviso verde de "guardado".
export function FormMessage({ error, success }) {
  if (error) return <p className="form__error" role="alert">{error}</p>
  if (success) return <p className="form__success" role="status">{success}</p>
  return null
}
