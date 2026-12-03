// components/Status.jsx — [P2 · Parte C] los estados de carga, error y vacío (lo pide el enunciado).
// Sustituye a setStatus() / loadList() de public/js/ui.js, que cambiaban el texto de un <p class="status">.
//
// Uso típico con useFetch:
//   const { data, loading, error } = useFetch('/api/news');
//   <Status loading={loading} error={error} empty={data?.length === 0} emptyText="No news yet." />
//
// Si no hay nada que decir, devuelve null: en React, devolver null = no pintar nada.
export default function Status({ loading, error, empty, emptyText = 'Nothing to show.', loadingText = 'Loading…' }) {
  if (loading) return <p className="status" role="status">{loadingText}</p>
  // role="alert": los lectores de pantalla leen el error en cuanto aparece.
  if (error) return <p className="status status--error" role="alert">{error.message}</p>
  if (empty) return <p className="status" role="status">{emptyText}</p>
  return null
}
