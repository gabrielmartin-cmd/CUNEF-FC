// =====================================================================================
// pages/News.jsx — [P2 · Parte C] noticias. Sustituye a public/News.html + js/news.js.
// =====================================================================================
//   GET    /api/news?sort=-createdAt   lista, más nuevas primero (todo el mundo)
//   POST   /api/news                   publicar (player o admin)
//   PUT    /api/news/:id               editar   (el AUTOR o el admin: lo comprueba el servidor -> 403)
//   DELETE /api/news/:id               borrar   (igual)
//
// Lo nuevo respecto a la P1:
//  - El formulario sirve para CREAR y para EDITAR: el estado `editing` dice qué noticia se edita (o null).
//  - "Esconder lo que el usuario no puede hacer": el formulario solo se pinta para player/admin, y los
//    botones Edit/Delete solo en las noticias que el servidor le dejaría cambiar (canChange).
//  - Tras crear/editar/borrar llamamos a reload() de useFetch para volver a pedir la lista.
// =====================================================================================
import { useState } from 'react'
import { api } from '../api.js'
import { useAuth } from '../hooks/useAuth.js'
import { useFetch } from '../hooks/useFetch.js'
import { useSubmit } from '../hooks/useSubmit.js'
import PageHero from '../components/PageHero.jsx'
import Status from '../components/Status.jsx'
import Field, { FormMessage } from '../components/Field.jsx'
import ContactCta from '../components/ContactCta.jsx'
import { formatDate } from '../utils/format.js'

const EMPTY = { title: '', information: '' }

function NewsForm({ editing, onDone, onCancel }) {
  const { submit, submitting, fieldErrors, formError, reset } = useSubmit()
  const [values, setValues] = useState(EMPTY)
  const [success, setSuccess] = useState('')

  // Cuando cambia la noticia que se edita, rellenamos el formulario con sus datos.
  // Patrón "ajustar el estado cuando cambia una prop" (recomendado por React en vez de un useEffect):
  // guardamos la prop anterior y, si es distinta, actualizamos el estado DURANTE el render.
  const [prevEditing, setPrevEditing] = useState(editing)
  if (editing !== prevEditing) {
    setPrevEditing(editing)
    setValues(editing ? { title: editing.title, information: editing.information } : EMPTY)
    if (editing) setSuccess('')      // al pasar de 'editando' a null tras guardar, el aviso verde se queda
    reset()
  }

  const change = (e) => setValues((v) => ({ ...v, [e.target.name]: e.target.value }))
  const body = { title: values.title.trim(), information: values.information.trim() }

  return (
    <section className="section" aria-labelledby="post-title">
      <div className="container">
        <header className="section__header">
          <p className="eyebrow">Players and staff</p>
          <h2 id="post-title">{editing ? 'Edit news' : 'Post news'}</h2>
        </header>
        <form className="form form--wide" noValidate onSubmit={(e) => submit(e, {
          request: () => (editing ? api.put(`/api/news/${editing.id}`, body) : api.post('/api/news', body)),
          onSuccess: () => {
            setSuccess(editing ? 'News updated.' : 'News published.')
            setValues(EMPTY)
            onDone()
          },
        })}>
          <Field label="Title" name="title" id="news-title" required maxLength={120}
            value={values.title} onChange={change} error={fieldErrors.title} />
          <Field as="textarea" label="Information" name="information" id="news-info" required maxLength={2000}
            value={values.information} onChange={change} error={fieldErrors.information} />
          <FormMessage error={formError} success={success} />
          <div className="card__actions">
            <button type="submit" disabled={submitting}>{editing ? 'Save changes' : 'Publish'}</button>
            {editing && <button type="button" className="btn--outline" onClick={onCancel}>Cancel editing</button>}
          </div>
        </form>
      </div>
    </section>
  )
}

function NewsCard({ item, canChange, onEdit, onDelete }) {
  return (
    <article className="card">
      <h3>{item.title}</h3>
      <p className="card__meta">
        <time dateTime={item.createdAt}>{formatDate(item.createdAt.slice(0, 10))}</time> · by {item.author.name || 'unknown'}
      </p>
      <p className="card__text">{item.information}</p>
      {canChange && (
        <div className="card__actions">
          <button type="button" className="btn--outline btn--small" onClick={onEdit}>Edit</button>
          <button type="button" className="btn--danger btn--small" onClick={onDelete}>Delete</button>
        </div>
      )}
    </article>
  )
}

export default function News() {
  const { user, hasRole } = useAuth()
  const { data: news, loading, error, reload } = useFetch('/api/news?sort=-createdAt')
  const [editing, setEditing] = useState(null)
  const [deleteError, setDeleteError] = useState(null)

  // Misma regla que el servidor (newsController): el admin, o el player que la escribió.
  const canChange = (n) => hasRole('admin') || (hasRole('player') && n.author.id === user.id)

  function startEditing(item) {
    setEditing(item)
    // Subimos al formulario para que se vea que ahora está en modo edición.
    document.getElementById('post-title')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  async function remove(item) {
    if (!confirm(`Delete "${item.title}"?`)) return
    setDeleteError(null)
    try {
      await api.del(`/api/news/${item.id}`)
      if (editing?.id === item.id) setEditing(null)
      reload()
    } catch (err) {
      setDeleteError(err)
    }
  }

  return (
    <>
      <PageHero eyebrow="Club news" title="Latest news"
        lead="Match updates, injuries and the stories behind the club — written by our players." />

      {hasRole('player', 'admin') && (
        <NewsForm editing={editing} onDone={() => { setEditing(null); reload() }} onCancel={() => setEditing(null)} />
      )}

      <section className="section" aria-labelledby="news-title-h">
        <div className="container">
          <header className="section__header">
            <p className="eyebrow">Newest first</p>
            <h2 id="news-title-h">Club news</h2>
          </header>
          {/* Sin datos todavía: "Loading…". Al recargar después de publicar se sigue viendo la lista anterior. */}
          <Status loading={loading && !news} loadingText="Loading news…" error={error ?? deleteError}
            empty={news?.length === 0} emptyText="No news yet." />
          <div className="card-grid">
            {/* key: React necesita un identificador único por elemento de una lista para saber cuál cambia */}
            {news?.map((n) => (
              <NewsCard key={n.id} item={n} canChange={canChange(n)} onEdit={() => startEditing(n)} onDelete={() => remove(n)} />
            ))}
          </div>
        </div>
      </section>

      <ContactCta />
    </>
  )
}
