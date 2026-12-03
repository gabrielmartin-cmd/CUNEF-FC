// =====================================================================================
// pages/Squad.jsx — [P2 · Parte C] plantilla (recurso PRINCIPAL). Sustituye a public/squad.html + js/squad.js.
// =====================================================================================
//   GET    /api/players?search=&position=&injured=&sort=   lista filtrada EN EL SERVIDOR (SQL, Parte A)
//   GET    /api/players/stats                              líderes de la temporada (SQL, Parte A)
//   POST   /api/players · PUT/DELETE /api/players/:id      solo admin (403 si no)
//
// Cómo funcionan los filtros en React:
//   cada control tiene su estado -> con ellos se monta la URL -> useFetch(URL)
//   Al cambiar un filtro cambia la URL, y useFetch vuelve a pedir la lista SOLO. No hay ningún
//   "addEventListener('change', loadPlayers)" como en la P1: React deduce qué hay que actualizar.
//   El buscador pasa por useDebouncedValue (300 ms) para no lanzar una petición por cada letra.
//
// Las opciones de los <select> (posiciones, estado físico, orden) vienen de GET /api/options:
// el enunciado pide que ningún <select> tenga las opciones escritas a mano en el cliente.
// =====================================================================================
import { useReducer, useState } from 'react'
import { api, query } from '../api.js'
import { useAuth } from '../hooks/useAuth.js'
import { useFetch } from '../hooks/useFetch.js'
import { useOptions } from '../hooks/useOptions.js'
import { useSubmit } from '../hooks/useSubmit.js'
import { useDebouncedValue } from '../hooks/useDebouncedValue.js'
import PageHero from '../components/PageHero.jsx'
import Status from '../components/Status.jsx'
import Dialog from '../components/Dialog.jsx'
import Field, { FormMessage } from '../components/Field.jsx'
import ContactCta from '../components/ContactCta.jsx'
import { capitalize, numberOrNull, todayStr } from '../utils/format.js'

// ---------- Tarjeta de un jugador ----------
function Detail({ term, value }) {
  return <div className="details__row"><dt>{term}</dt><dd>{value ?? '–'}</dd></div>
}

function PlayerCard({ player: p, isAdmin, onEdit, onDelete }) {
  return (
    <article className="player-card card">
      <span className="player-card__number" aria-hidden="true">{p.shirtNumber}</span>
      <span className="player-card__position badge">{capitalize(p.position)}</span>
      <h3>{p.name}{p.injured && <> <span className="badge badge--injured">Injured</span></>}</h3>
      {p.description && <p className="card__text">{p.description}</p>}
      <dl className="details">
        <Detail term="Number" value={p.shirtNumber} />
        <Detail term="Age" value={p.age} />
        <Detail term="Goals" value={p.goals} />
        <Detail term="Assists" value={p.assists} />
        <Detail term="Appearances" value={p.appearances} />
      </dl>
      {isAdmin && (
        <div className="card__actions">
          <button type="button" className="btn--outline btn--small" onClick={onEdit}>Edit</button>
          <button type="button" className="btn--danger btn--small" onClick={onDelete}>Delete</button>
        </div>
      )}
    </article>
  )
}

// ---------- Estadísticas ----------
function StatCard({ title, value, unit, note }) {
  return (
    <article className="stat-card card">
      <h3>{title}</h3>
      <p className="stat-card__value">{value}<span>{unit}</span></p>
      <p className="stat-card__player">{note}</p>
    </article>
  )
}

function SquadStats({ stats: s, loading, error }) {
  if (!s) return <Status loading={loading} loadingText="Loading stats…" error={error} />
  const leader = (title, l, unit) => <StatCard title={title} value={l?.value ?? 0} unit={unit} note={l?.name ?? '–'} />
  return (
    <>
      <Status error={error} empty={s.total === 0} emptyText="No players yet." />
      <div className="card-grid">
        {leader('Top scorer', s.leaders.goals, 'goals')}
        {leader('Most assists', s.leaders.assists, 'assists')}
        {leader('Most appearances', s.leaders.appearances, 'matches')}
        <StatCard title="Squad" value={s.total} unit="players"
          note={`${s.available} available · ${s.injured} injured · avg. age ${s.averageAge}`} />
      </div>
    </>
  )
}

// =====================================================================================
// Formulario de jugador con useReducer  (hook NUEVO de la Parte C, explicado en el AI report)
// =====================================================================================
// El formulario tiene 11 campos. Con useState serían 11 estados (o un objeto y una función "change"
// como en Signup). useReducer centraliza TODOS los cambios en una función pura, el "reducer":
//     (estado actual, acción) -> estado nuevo
// y los componentes solo "despachan" acciones: dispatch({ type: 'change', name: 'goals', value: '3' }).
// Ventaja: todas las reglas de cómo cambia el formulario están en UN sitio y se pueden probar sin React.
function playerFormReducer(state, action) {
  switch (action.type) {
    case 'change':
      return { ...state, [action.name]: action.value }
    case 'toggleInjured':
      return { ...state, injured: !state.injured }
    default:
      throw new Error(`Unknown action: ${action.type}`)
  }
}

// Valores iniciales: los del jugador que se edita, o los de uno nuevo (goles/asistencias/partidos a 0).
// Los <input type="number"> trabajan con TEXTO, por eso pasamos los números a String.
function initialValues(player) {
  if (!player) {
    return { name: '', shirtNumber: '', position: 'goalkeeper', dob: '', height: '', weight: '',
      goals: '0', assists: '0', appearances: '0', description: '', injured: false }
  }
  const text = (n) => (n === null || n === undefined ? '' : String(n))
  return { name: player.name, shirtNumber: text(player.shirtNumber), position: player.position, dob: player.dob,
    height: text(player.height), weight: text(player.weight), goals: text(player.goals), assists: text(player.assists),
    appearances: text(player.appearances), description: player.description ?? '', injured: player.injured }
}

// Lo que se envía al servidor: números de verdad (o null) y textos sin espacios sobrantes.
function toBody(v) {
  return {
    name: v.name.trim(), shirtNumber: numberOrNull(v.shirtNumber), position: v.position, dob: v.dob,
    height: numberOrNull(v.height), weight: numberOrNull(v.weight), goals: numberOrNull(v.goals),
    assists: numberOrNull(v.assists), appearances: numberOrNull(v.appearances),
    injured: v.injured, description: v.description.trim() || null,
  }
}

function PlayerDialog({ player, positions, onClose, onSaved }) {
  // 3er argumento de useReducer = función que calcula el estado inicial (solo se ejecuta una vez).
  const [values, dispatch] = useReducer(playerFormReducer, player, initialValues)
  const { submit, submitting, fieldErrors, formError } = useSubmit()

  // Todos los campos usan la misma acción: el `name` del input dice qué propiedad cambia.
  const change = (e) => dispatch({ type: 'change', name: e.target.name, value: e.target.value })
  // Atajo para no repetir name/value/onChange/error en cada <Field>.
  const field = (name) => ({ name, id: `p-${name}`, value: values[name], onChange: change, error: fieldErrors[name] })

  return (
    <Dialog titleId="player-dialog-title" onClose={onClose}>
      <form className="dialog__body" noValidate onSubmit={(e) => submit(e, {
        // Regla extra que el HTML no sabe comprobar: la fecha de nacimiento tiene que ser pasada.
        check: () => (values.dob && values.dob >= todayStr() ? [{ field: 'dob', message: 'Date of birth must be in the past' }] : []),
        request: () => (player ? api.put(`/api/players/${player.id}`, toBody(values)) : api.post('/api/players', toBody(values))),
        onSuccess: onSaved,
      })}>
        <h2 id="player-dialog-title" className="dialog__title">{player ? `Edit — ${player.name}` : 'New player'}</h2>
        <div className="field-row">
          <Field label="Name" required maxLength={50} {...field('name')} />
          <Field label="Shirt number" type="number" min={1} max={99} step={1} required {...field('shirtNumber')} />
        </div>
        <div className="field-row">
          <Field as="select" label="Position" required {...field('position')}>
            {positions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Field>
          <Field label="Date of birth" type="date" required {...field('dob')} />
        </div>
        <div className="field-row">
          <Field label="Height (cm)" type="number" min={140} max={220} step={1} required {...field('height')} />
          <Field label="Weight (kg)" type="number" min={40} max={150} step={1} required {...field('weight')} />
        </div>
        <div className="field-row">
          <Field label="Goals" type="number" min={0} max={500} step={1} required {...field('goals')} />
          <Field label="Assists" type="number" min={0} max={500} step={1} required {...field('assists')} />
          <Field label="Appearances" type="number" min={0} max={500} step={1} required {...field('appearances')} />
        </div>
        <Field as="textarea" label="Description" maxLength={300} {...field('description')} />
        <Field type="checkbox" label="Injured" name="injured" id="p-injured" checked={values.injured}
          onChange={() => dispatch({ type: 'toggleInjured' })} error={fieldErrors.injured} />
        {/* p. ej. 409 "Shirt number 7 is already taken in this team" */}
        <FormMessage error={formError} />
        <div className="dialog__actions">
          <button type="button" className="btn--outline" onClick={onClose}>Cancel</button>
          <button type="submit" disabled={submitting}>{submitting ? 'Saving…' : 'Save player'}</button>
        </div>
      </form>
    </Dialog>
  )
}

// =====================================================================================
// Página
// =====================================================================================
export default function Squad() {
  const { hasRole } = useAuth()
  const isAdmin = hasRole('admin')
  const options = useOptions()

  // Filtros (estado) -> URL -> useFetch
  const [search, setSearch] = useState('')
  const [position, setPosition] = useState('')
  const [injured, setInjured] = useState('')
  const [sort, setSort] = useState('name')
  const debouncedSearch = useDebouncedValue(search.trim(), 300)

  const players = useFetch('/api/players' + query({ search: debouncedSearch, position, injured, sort }))
  const stats = useFetch('/api/players/stats')

  // undefined = diálogo cerrado · null = jugador nuevo · objeto = editando ese jugador
  const [editing, setEditing] = useState(undefined)
  const [deleteError, setDeleteError] = useState(null)

  // Después de crear/editar/borrar: se vuelven a pedir la lista y las estadísticas (sin recargar la página).
  const refresh = () => { players.reload(); stats.reload() }

  async function remove(p) {
    if (!confirm(`Delete ${p.name}? Their attendances and call-ups will be deleted too.`)) return
    setDeleteError(null)
    try {
      await api.del(`/api/players/${p.id}`)
      refresh()
    } catch (err) {
      setDeleteError(err)          // p. ej. 409: el jugador tiene una cuenta de usuario (RESTRICT en la BD)
    }
  }

  return (
    <>
      <PageHero eyebrow="First team" title="Squad" lead="Meet the players who wear the CUNEF FC shirt." />

      <section className="section" aria-labelledby="players-title">
        <div className="container">
          <header className="section__header">
            <p className="eyebrow">The players</p>
            <h2 id="players-title">Our warriors</h2>
          </header>

          <form className="toolbar" role="search" onSubmit={(e) => e.preventDefault()}>
            <div className="toolbar__group">
              <label htmlFor="search-input">Search</label>
              <input type="search" id="search-input" maxLength={50} placeholder="Player name…"
                value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <div className="toolbar__group">
              <label htmlFor="position-filter">Position</label>
              <select id="position-filter" value={position} onChange={(e) => setPosition(e.target.value)}>
                <option value="">All</option>
                {options.positions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div className="toolbar__group">
              <label htmlFor="injured-filter">Fitness</label>
              <select id="injured-filter" value={injured} onChange={(e) => setInjured(e.target.value)}>
                <option value="">All</option>
                {options.injuredStates.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div className="toolbar__group">
              <label htmlFor="sort-select">Sort by</label>
              <select id="sort-select" value={sort} onChange={(e) => setSort(e.target.value)}>
                {options.playerSorts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            {isAdmin && <button type="button" onClick={() => setEditing(null)}>New player</button>}
          </form>

          <Status loading={players.loading && !players.data} loadingText="Loading players…"
            error={players.error ?? deleteError} empty={players.data?.length === 0} emptyText="No players match your search." />
          <div className="card-grid" aria-busy={players.loading}>
            {players.data?.map((p) => (
              <PlayerCard key={p.id} player={p} isAdmin={isAdmin} onEdit={() => setEditing(p)} onDelete={() => remove(p)} />
            ))}
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="leaders-title">
        <div className="container">
          <header className="section__header">
            <p className="eyebrow">This season</p>
            <h2 id="leaders-title">Top player stats</h2>
          </header>
          <SquadStats stats={stats.data} loading={stats.loading} error={stats.error} />
        </div>
      </section>

      <ContactCta />

      {/* key: si se pasa de editar a un jugador a otro, React crea un formulario NUEVO con sus datos */}
      {editing !== undefined && (
        <PlayerDialog key={editing?.id ?? 'new'} player={editing} positions={options.positions}
          onClose={() => setEditing(undefined)} onSaved={() => { setEditing(undefined); refresh() }} />
      )}
    </>
  )
}
