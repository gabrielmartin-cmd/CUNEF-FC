// =====================================================================================
// pages/Training.jsx — [P2 · Parte C] calendario de entrenamientos y asistencia.
// Sustituye a public/training.html + js/training.js.
// =====================================================================================
//   training-sessions: GET /api/training-sessions?from=&to=&type=&sort=date · POST · PUT/DELETE /:id (admin)
//   attendances:       GET /api/attendances?sessionId= | ?from=&to=
//                      PUT /:id (el player la SUYA, el admin cualquiera) · POST · DELETE /:id (admin)
//
// Qué ve cada uno (lo decide el SERVIDOR; aquí solo adaptamos la interfaz):
//   visitante / fan -> solo sesiones públicas, sin asistencia
//   player          -> todas las sesiones + confirmar o justificar SU asistencia
//   admin           -> gestión completa: sesiones y asistencia de toda la plantilla
//
// Estructura en componentes (en la P1 era una sola función renderDetail() de 40 líneas):
//   Training  ─┬─ toolbar (mes + filtro de tipo)        estado: view, type, selectedId
//              ├─ Agenda (sesiones agrupadas por día)
//              └─ SessionDetail ─┬─ PlayerAttendance
//                                └─ AdminAttendance ── AttendanceRow (una por jugador)
//   + SessionDialog (crear/editar) y ConfirmDelete
// =====================================================================================
import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, query } from '../api.js'
import { useAuth } from '../hooks/useAuth.js'
import { useFetch } from '../hooks/useFetch.js'
import { useOptions } from '../hooks/useOptions.js'
import { useSubmit } from '../hooks/useSubmit.js'
import PageHero from '../components/PageHero.jsx'
import Status from '../components/Status.jsx'
import Dialog from '../components/Dialog.jsx'
import Field, { FormMessage } from '../components/Field.jsx'
import { capitalize, formatDate, OWN_TEAM_ID, parseLocal, toDateStr, todayStr } from '../utils/format.js'

const STATUS_BADGE = { confirmed: 'badge--ok', absent: 'badge--loss', injured: 'badge--injured', pending: 'badge--muted' }
const DEFAULT_LOCATION = 'Campos de Fútbol Ganapanes'
const LONG_DAY = { weekday: 'long', month: 'long', day: 'numeric' }

const StatusBadge = ({ status, extra = '' }) => <span className={`badge ${STATUS_BADGE[status] || ''}`}>{capitalize(status)}{extra}</span>
const Notice = ({ children }) => <p className="notice">{children}</p>
const hasStarted = (s) => parseLocal(`${s.date}T${s.startTime}`) <= new Date()
// La API pide el objeto COMPLETO en el PUT (como en la P1)
const attendanceBody = (a, status, reason) => ({ sessionId: a.sessionId, playerId: a.playerId, status, reason: reason || null })

// Primer y último día del mes que se está viendo -> ?from=&to=
function monthRange({ year, month }) {
  return { from: toDateStr(new Date(year, month, 1)), to: toDateStr(new Date(year, month + 1, 0)) }
}

// ---------- Agenda: sesiones agrupadas por día ----------
function Agenda({ sessions, selectedId, onSelect, showPrivate, myAttendance }) {
  // Map fecha -> [sesiones]. Las sesiones ya vienen ordenadas por fecha (sort=date, lo hace el SQL).
  const byDay = new Map()
  for (const s of sessions) byDay.set(s.date, [...(byDay.get(s.date) || []), s])

  return (
    <div className="agenda">
      {[...byDay.entries()].map(([date, items]) => (
        <section className="agenda__day" key={date}>
          <h3 className="agenda__date">{formatDate(date, LONG_DAY)}</h3>
          <ul>
            {items.map((s) => (
              <li key={s.id}>
                <button type="button" className="session-item" aria-pressed={s.id === selectedId} onClick={() => onSelect(s.id)}>
                  <span className="session-item__time">{s.startTime}</span>
                  <span className="session-item__main">
                    <span className="badge">{capitalize(s.type)}</span>
                    {showPrivate && !s.isPublic && <span className="badge badge--muted">Private</span>}
                    {myAttendance.get(s.id) && <StatusBadge status={myAttendance.get(s.id).status} />}
                  </span>
                  <span className="session-item__where">{s.location}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

// ---------- Player: su propia asistencia ----------
function PlayerAttendance({ session, attendance, onSaved }) {
  const [reason, setReason] = useState(attendance?.reason ?? '')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  if (!attendance) return <Notice>You have no attendance record for this session.</Notice>

  async function answer(status) {
    const text = reason.trim()
    // Misma regla que el servidor (CHECK de la tabla attendances): ausente => motivo obligatorio.
    if (status === 'absent' && !text) return setError('Please write a reason if you cannot attend.')
    setError('')
    setSaving(true)
    try {
      await api.put(`/api/attendances/${attendance.id}`, attendanceBody(attendance, status, status === 'absent' ? text : null))
      onSaved()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="session-detail">
      <h3>Your attendance</h3>
      <p>
        <StatusBadge status={attendance.status} />{' '}
        {attendance.reason && <span className="card__meta">“{attendance.reason}”</span>}
      </p>
      {hasStarted(session) ? (
        <Notice>This session has already started: attendance is closed.</Notice>
      ) : (
        <>
          <Field as="textarea" label="Reason (required if you cannot attend)" name="reason" id="att-reason" maxLength={300}
            value={reason} onChange={(e) => setReason(e.target.value)} error={error || undefined} />
          <div className="card__actions">
            <button type="button" disabled={saving} onClick={() => answer('confirmed')}>I’ll be there</button>
            <button type="button" disabled={saving} className="btn--outline" onClick={() => answer('absent')}>I can’t attend</button>
          </div>
        </>
      )}
    </div>
  )
}

// ---------- Admin: una fila de la tabla de asistencia ----------
// Cada fila tiene su PROPIO estado (lo que el admin ha cambiado y aún no ha guardado).
function AttendanceRow({ row, statuses, onChanged, onError }) {
  const [status, setStatus] = useState(row.status)
  const [reason, setReason] = useState(row.reason ?? '')

  async function save() {
    if (status === 'absent' && !reason.trim()) return onError('A reason is required when the status is Absent.')
    try {
      await api.put(`/api/attendances/${row.id}`, attendanceBody(row, status, reason.trim()))
      onChanged()
    } catch (err) { onError(err.message) }
  }

  async function remove() {
    if (!confirm(`Remove ${row.playerName} from the session?`)) return
    try {
      await api.del(`/api/attendances/${row.id}`)
      onChanged()
    } catch (err) { onError(err.message) }
  }

  return (
    <tr>
      <td>{row.playerName}</td>
      <td>
        <select aria-label={`Status of ${row.playerName}`} value={status} onChange={(e) => setStatus(e.target.value)}>
          {statuses.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </td>
      <td>
        <input type="text" maxLength={300} aria-label={`Reason for ${row.playerName}`} value={reason}
          onChange={(e) => setReason(e.target.value)} />
      </td>
      <td>
        <div className="card__actions">
          <button type="button" className="btn--small" onClick={save}>Save</button>
          <button type="button" className="btn--danger btn--small" onClick={remove}>Remove</button>
        </div>
      </td>
    </tr>
  )
}

// ---------- Admin: asistencia de toda la plantilla ----------
function AdminAttendance({ session, statuses, onError, onChanged }) {
  const rows = useFetch('/api/attendances' + query({ sessionId: session.id }))
  const players = useFetch('/api/players?sort=name')
  const [addId, setAddId] = useState('')

  if (!rows.data || !players.data) {
    return <Status loading={rows.loading || players.loading} loadingText="Loading attendance…" error={rows.error ?? players.error} />
  }

  const refresh = () => { rows.reload(); onChanged() }
  const counts = Object.fromEntries(statuses.map((o) => [o.value, rows.data.filter((r) => r.status === o.value).length]))
  // Jugadores de CUNEF que todavía no están en esta sesión (p. ej. fichajes nuevos)
  const missing = players.data.filter((p) => p.teamId === OWN_TEAM_ID && !rows.data.some((r) => r.playerId === p.id))
  const selectedAdd = addId || String(missing[0]?.id ?? '')

  async function add() {
    try {
      await api.post('/api/attendances', { sessionId: session.id, playerId: Number(selectedAdd), status: 'pending', reason: null })
      setAddId('')
      refresh()
    } catch (err) { onError(err.message) }
  }

  return (
    <div className="session-detail">
      <h3>Squad attendance</h3>
      <div className="attendance-summary">
        {statuses.map((o) => <StatusBadge key={o.value} status={o.value} extra={` · ${counts[o.value]}`} />)}
      </div>
      {rows.data.length ? (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Squad attendance">
          <table className="simple-table">
            <thead>
              <tr>
                <th scope="col">Player</th><th scope="col">Status</th><th scope="col">Reason</th>
                <th scope="col"><span className="visually-hidden">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {/* key con status y reason: al recargar tras guardar, la fila se crea de nuevo con los valores del servidor */}
              {rows.data.map((r) => (
                <AttendanceRow key={`${r.id}-${r.status}-${r.reason}`} row={r} statuses={statuses} onChanged={refresh} onError={onError} />
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Notice>Nobody is registered for this session yet.</Notice>
      )}
      {missing.length > 0 && (
        <div className="toolbar">
          <div className="toolbar__group">
            <label htmlFor="add-player">Add player</label>
            <select id="add-player" value={selectedAdd} onChange={(e) => setAddId(e.target.value)}>
              {missing.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <button type="button" className="btn--small" onClick={add}>Add as pending</button>
        </div>
      )}
    </div>
  )
}

// ---------- Panel de detalle de la sesión seleccionada ----------
function SessionDetail({ session: s, myAttendance, statuses, onEdit, onDelete, onAttendanceChanged }) {
  const { user, hasRole } = useAuth()
  const [message, setMessage] = useState('')

  let attendance
  if (!user) {
    attendance = <Notice><Link to="/login" state={{ from: '/training' }}>Log in</Link> as a player to see and confirm your attendance.</Notice>
  } else if (hasRole('fan')) {
    attendance = <Notice>Attendance is managed by the players and the coaching staff.</Notice>
  } else if (hasRole('admin')) {
    attendance = <AdminAttendance session={s} statuses={statuses} onError={setMessage} onChanged={() => setMessage('')} />
  } else if (!user.playerId) {
    attendance = <Notice>Your account is not linked to a player yet. Ask an admin to link it.</Notice>
  } else {
    attendance = <PlayerAttendance key={myAttendance?.status} session={s} attendance={myAttendance} onSaved={onAttendanceChanged} />
  }

  return (
    <div className="session-detail">
      <header>
        <p className="eyebrow">{formatDate(s.date, LONG_DAY)} · {s.startTime}</p>
        <h2>{capitalize(s.type)} session</h2>
      </header>
      <dl className="details details--flush">
        <div className="details__row"><dt>Location</dt><dd>{s.location}</dd></div>
        <div className="details__row"><dt>Visibility</dt><dd>{s.isPublic ? 'Public' : 'Players only'}</dd></div>
      </dl>
      <div>
        <h3>Notes</h3>
        <p className="card__text">{s.notes || 'No notes for this session.'}</p>
      </div>
      {hasRole('admin') && (
        <div className="card__actions">
          <button type="button" className="btn--outline btn--small" onClick={onEdit}>Edit session</button>
          <button type="button" className="btn--danger btn--small" onClick={onDelete}>Delete session</button>
        </div>
      )}
      <FormMessage error={message} />
      {attendance}
    </div>
  )
}

// ---------- Admin: crear / editar sesión ----------
function SessionDialog({ session, types, onClose, onSaved }) {
  const { submit, submitting, fieldErrors, formError } = useSubmit()
  const [values, setValues] = useState(() => (session
    ? { date: session.date, startTime: session.startTime, location: session.location, type: session.type,
        notes: session.notes ?? '', isPublic: session.isPublic }
    : { date: '', startTime: '', location: DEFAULT_LOCATION, type: types[0]?.value ?? '', notes: '', isPublic: false }))

  const change = (e) => {
    const { name, type, value, checked } = e.target
    setValues((v) => ({ ...v, [name]: type === 'checkbox' ? checked : value }))
  }
  const field = (name) => ({ name, id: `s-${name}`, value: values[name], onChange: change, error: fieldErrors[name] })
  const body = { ...values, location: values.location.trim(), notes: values.notes.trim() || null }

  return (
    <Dialog titleId="session-title" onClose={onClose}>
      <form className="dialog__body" noValidate onSubmit={(e) => submit(e, {
        check: () => (!session && values.date && values.date < todayStr()
          ? [{ field: 'date', message: 'A new session cannot be in the past' }] : []),
        // El POST también crea la asistencia "pending" de toda la plantilla (transacción en el modelo, Parte A)
        request: () => (session ? api.put(`/api/training-sessions/${session.id}`, body) : api.post('/api/training-sessions', body)),
        onSuccess: onSaved,
      })}>
        <h2 id="session-title" className="dialog__title">{session ? 'Edit session' : 'New session'}</h2>
        <div className="field-row">
          <Field label="Date" type="date" required {...field('date')} />
          <Field label="Start time" type="time" required {...field('startTime')} />
        </div>
        <div className="field-row">
          <Field label="Location" required maxLength={100} {...field('location')} />
          <Field as="select" label="Type" required {...field('type')}>
            {types.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Field>
        </div>
        <Field as="textarea" label="Notes" maxLength={500} {...field('notes')} />
        <Field type="checkbox" label="Public session (visible to visitors and fans)" name="isPublic" id="s-public"
          checked={values.isPublic} onChange={change} error={fieldErrors.isPublic} />
        <FormMessage error={formError} />
        <div className="dialog__actions">
          <button type="button" className="btn--outline" onClick={onClose}>Cancel</button>
          <button type="submit" disabled={submitting}>{submitting ? 'Saving…' : 'Save session'}</button>
        </div>
      </form>
    </Dialog>
  )
}

function ConfirmDelete({ onCancel, onConfirm }) {
  return (
    <Dialog titleId="confirm-title" className="dialog--narrow" onClose={onCancel}>
      <div className="dialog__body">
        <h2 id="confirm-title" className="dialog__title">Delete session?</h2>
        <p>The session and the attendance of every player will be deleted. This cannot be undone.</p>
        <div className="dialog__actions">
          <button type="button" className="btn--outline" onClick={onCancel}>Keep it</button>
          <button type="button" className="btn--danger" onClick={onConfirm}>Delete</button>
        </div>
      </div>
    </Dialog>
  )
}

// =====================================================================================
// Página
// =====================================================================================
export default function Training() {
  const { user, hasRole } = useAuth()
  const options = useOptions()
  const isPlayer = hasRole('player') && !!user?.playerId
  const privileged = hasRole('player', 'admin')

  const [view, setView] = useState(() => { const d = new Date(); return { year: d.getFullYear(), month: d.getMonth() } })
  const [type, setType] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [editing, setEditing] = useState(undefined)       // undefined = cerrado · null = nueva · objeto = editar
  const [confirming, setConfirming] = useState(false)
  const [actionError, setActionError] = useState(null)
  const detailRef = useRef(null)

  const range = monthRange(view)
  const sessions = useFetch('/api/training-sessions' + query({ ...range, type, sort: 'date' }))
  // Solo el player pide su asistencia del mes (path null = useFetch no pide nada)
  const mine = useFetch(isPlayer ? '/api/attendances' + query(range) : null)
  const myAttendance = new Map((mine.data ?? []).map((a) => [a.sessionId, a]))

  // La sesión seleccionada se DEDUCE de la lista: si cambia de mes o se borra, deja de existir sola.
  const selected = sessions.data?.find((s) => s.id === selectedId) ?? null
  const monthLabel = new Date(view.year, view.month, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

  const shift = (n) => { const d = new Date(view.year, view.month + n, 1); setView({ year: d.getFullYear(), month: d.getMonth() }) }

  function select(id) {
    setSelectedId(id)
    // En móvil el detalle está DEBAJO de la lista: bajamos hasta él.
    if (window.matchMedia('(max-width: 55.99rem)').matches) detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function saved(session) {
    setEditing(undefined)
    const d = parseLocal(session.date)
    setView({ year: d.getFullYear(), month: d.getMonth() })   // vamos al mes de la sesión guardada…
    setSelectedId(session.id)                                  // …y la dejamos seleccionada
    sessions.reload()
  }

  async function deleteSession() {
    setConfirming(false)
    setActionError(null)
    try {
      await api.del(`/api/training-sessions/${selected.id}`)
      setSelectedId(null)
      sessions.reload()
    } catch (err) { setActionError(err) }
  }

  return (
    <>
      <PageHero eyebrow="Squad schedule" title="Training" lead="Training calendar, session notes and attendance for the CUNEF FC squad." />

      <section className="section" aria-labelledby="calendar-title">
        <div className="container">
          <header className="section__header">
            <p className="eyebrow">Calendar</p>
            <h2 id="calendar-title">Training sessions</h2>
          </header>

          {!privileged && (
            <p className="notice">
              You are seeing the <strong>public</strong> sessions. <Link to="/login" state={{ from: '/training' }}>Log in</Link> as
              a player to see the full schedule and confirm your attendance.
            </p>
          )}

          <div className="toolbar">
            <div className="toolbar__group">
              <button type="button" className="btn--outline btn--small" aria-label="Previous month" onClick={() => shift(-1)}>&lsaquo;</button>
              <h3 aria-live="polite">{monthLabel}</h3>
              <button type="button" className="btn--outline btn--small" aria-label="Next month" onClick={() => shift(1)}>&rsaquo;</button>
            </div>
            <div className="toolbar__group">
              <label htmlFor="type-filter">Type</label>
              {/* El filtro lo aplica el SERVIDOR (?type=); las opciones vienen de /api/options */}
              <select id="type-filter" value={type} onChange={(e) => setType(e.target.value)}>
                <option value="">All</option>
                {options.trainingTypes.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
              {hasRole('admin') && <button type="button" onClick={() => setEditing(null)}>New session</button>}
            </div>
          </div>

          <Status loading={sessions.loading && !sessions.data} loadingText="Loading sessions…"
            error={sessions.error ?? mine.error ?? actionError} empty={sessions.data?.length === 0} emptyText="No sessions this month." />
          <div className="split split--even">
            <Agenda sessions={sessions.data ?? []} selectedId={selectedId} onSelect={select}
              showPrivate={privileged} myAttendance={myAttendance} />
            <aside className="info-panel" aria-label="Session details" aria-live="polite" ref={detailRef}>
              {selected ? (
                // key: al elegir otra sesión, el panel se crea de nuevo (se limpian mensajes y campos)
                <SessionDetail key={selected.id} session={selected} myAttendance={myAttendance.get(selected.id)}
                  statuses={options.attendanceStatuses} onEdit={() => setEditing(selected)}
                  onDelete={() => setConfirming(true)} onAttendanceChanged={mine.reload} />
              ) : (
                <p className="status">Select a session to see its notes and attendance.</p>
              )}
            </aside>
          </div>
        </div>
      </section>

      {editing !== undefined && (
        <SessionDialog key={editing?.id ?? 'new'} session={editing} types={options.trainingTypes}
          onClose={() => setEditing(undefined)} onSaved={saved} />
      )}
      {confirming && <ConfirmDelete onCancel={() => setConfirming(false)} onConfirm={deleteSession} />}
    </>
  )
}
