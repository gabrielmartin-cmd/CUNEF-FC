// =====================================================================================
// pages/Season.jsx — [P2 · Parte C] temporada. Sustituye a public/Season.html + js/season.js.
// =====================================================================================
//   matches:   GET /api/matches?status=upcoming|played&teamId=1 · POST · PUT/DELETE /:id   (admin)
//   callup:    GET/PUT /api/matches/:id/callup  (publicar = PUT del partido con callupPublished cambiado)
//   teams:     GET /api/teams · POST · PUT/DELETE /:id                                    (admin)
//   standings: GET /api/standings  (clasificación calculada en SQL con una CTE, Parte A)
//
// Cada sección es un componente con su propio useFetch. Después de un cambio, `refresh` vuelve a pedir
// lo que puede haber cambiado (p. ej. renombrar un equipo cambia partidos, clasificación y tabla de equipos).
// En la P1 eso eran loadMatches() / loadStandings() / loadTeams() llamadas a mano.
// =====================================================================================
import { useState } from 'react'
import { api, query } from '../api.js'
import { useAuth } from '../hooks/useAuth.js'
import { useFetch } from '../hooks/useFetch.js'
import { useSubmit } from '../hooks/useSubmit.js'
import PageHero from '../components/PageHero.jsx'
import Status from '../components/Status.jsx'
import Dialog from '../components/Dialog.jsx'
import Field, { FormMessage } from '../components/Field.jsx'
import { capitalize, formatDate, formatTime, numberOrNull, OWN_TEAM_ID, todayStr } from '../utils/format.js'

// Partido de la API -> body del PUT (PUT sustituye el partido ENTERO: hay que mandar todos los campos)
const matchBody = (m) => ({
  date: m.date, location: m.location, homeTeamId: m.homeTeamId, awayTeamId: m.awayTeamId,
  homeGoals: m.homeGoals, awayGoals: m.awayGoals, callupPublished: m.callupPublished,
})

function Detail({ term, children }) {
  return <div className="details__row"><dt>{term}</dt><dd>{children}</dd></div>
}

function MatchActions({ onCallup, onEdit, onDelete }) {
  return (
    <div className="card__actions">
      {onCallup && <button type="button" className="btn--outline btn--small" onClick={onCallup}>Manage call-up</button>}
      <button type="button" className="btn--outline btn--small" onClick={onEdit}>Edit</button>
      <button type="button" className="btn--danger btn--small" onClick={onDelete}>Delete</button>
    </div>
  )
}

// ---------- Convocatoria dentro de la tarjeta de un partido ----------
function CallupSummary({ match, isAdmin }) {
  // Si no está publicada, solo el admin la puede pedir (el servidor responde 404 a los demás).
  const canSee = match.callupPublished || isAdmin
  const { data: list, error } = useFetch(canSee ? `/api/matches/${match.id}/callup` : null)
  const note = (text) => <p className="card__meta callup">{text}</p>

  if (!canSee || error?.status === 404) return note('Call-up not published yet.')
  if (error) return note(error.message)
  if (!list) return null
  if (!list.length && !match.callupPublished) return note('No call-up saved yet.')

  const item = (p) => <li key={p.playerId} className={p.injured ? 'is-injured' : ''}>{p.shirtNumber ? `#${p.shirtNumber} ` : ''}{p.name}</li>
  const starters = list.filter((p) => p.role === 'starter')
  const subs = list.filter((p) => p.role === 'substitute')
  return (
    <details className="callup" open={match.callupPublished}>
      <summary>Call-up{match.callupPublished ? '' : ' (draft · not public)'}: {starters.length} starters, {subs.length} substitutes</summary>
      <h4>Starters</h4>
      <ul>{starters.map(item)}</ul>
      <h4>Substitutes</h4>
      <ul>{subs.length ? subs.map(item) : <li>None</li>}</ul>
    </details>
  )
}

function FixtureCard({ match: m, isAdmin, actions }) {
  return (
    <article className="fixture-card card">
      <span className="badge">League Match</span>
      <h3 className="fixture-card__teams">{m.homeTeam.name} <span className="fixture-card__vs">vs</span> {m.awayTeam.name}</h3>
      <dl className="details">
        <Detail term="Date"><time dateTime={m.date.slice(0, 10)}>{formatDate(m.date)}</time></Detail>
        <Detail term="Time"><time dateTime={formatTime(m.date)}>{formatTime(m.date)}</time></Detail>
        <Detail term="Location">{m.location}</Detail>
      </dl>
      {/* key: si se publica o se edita el partido, el resumen vuelve a pedir la convocatoria */}
      <CallupSummary key={`${m.id}-${m.callupPublished}`} match={m} isAdmin={isAdmin} />
      {actions}
    </article>
  )
}

function ResultCard({ match: m, actions }) {
  // Victoria / derrota / empate desde el punto de vista de CUNEF FC
  const diff = m.homeTeam.id === OWN_TEAM_ID ? m.homeGoals - m.awayGoals : m.awayGoals - m.homeGoals
  const [label, cls] = diff > 0 ? ['Victory', 'badge--win'] : diff < 0 ? ['Defeat', 'badge--loss'] : ['Draw', 'badge--draw']
  return (
    <article className="result-card card">
      <h3 className="result-card__score">
        <span className="result-card__team">{m.homeTeam.name}</span>
        <span className="result-card__value">{m.homeGoals} - {m.awayGoals}</span>
        <span className="result-card__team">{m.awayTeam.name}</span>
      </h3>
      <div className="result-card__footer">
        <p className="card__meta"><time dateTime={m.date.slice(0, 10)}>{formatDate(m.date)}</time></p>
        <span className={`badge ${cls}`}>{label}</span>
      </div>
      {actions}
    </article>
  )
}

// ---------- Clasificación ----------
function Standings({ rows, loading, error }) {
  const matchday = Math.max(0, ...(rows ?? []).map((r) => r.played))
  const gd = (n) => (n > 0 ? `+${n}` : String(n))
  return (
    <>
      <Status loading={loading && !rows} loadingText="Loading standings…" error={error} empty={rows?.length === 0} emptyText="No teams yet." />
      <div className="table-wrap" role="region" aria-labelledby="standings-caption" tabIndex={0}>
        <table className="standings">
          <caption id="standings-caption">University League{rows ? ` — Matchday ${matchday}` : ''}</caption>
          <thead>
            <tr>
              <th scope="col"><abbr title="Position">#</abbr></th>
              <th scope="col">Team</th>
              <th scope="col"><abbr title="Played">P</abbr></th>
              <th scope="col"><abbr title="Won">W</abbr></th>
              <th scope="col"><abbr title="Drawn">D</abbr></th>
              <th scope="col"><abbr title="Lost">L</abbr></th>
              <th scope="col"><abbr title="Goal difference">GD</abbr></th>
              <th scope="col"><abbr title="Points">Pts</abbr></th>
            </tr>
          </thead>
          <tbody>
            {rows?.map((r) => (
              <tr key={r.teamId} className={r.teamId === OWN_TEAM_ID ? 'is-cunef' : ''}>
                <th scope="row">{r.position}</th><td>{r.team}</td><td>{r.played}</td><td>{r.won}</td>
                <td>{r.drawn}</td><td>{r.lost}</td><td>{gd(r.goalDifference)}</td><td>{r.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

// ---------- Admin: diálogo de partido ----------
function MatchDialog({ match, teams, onClose, onSaved }) {
  const { submit, submitting, fieldErrors, formError } = useSubmit()
  const [values, setValues] = useState(() => (match
    ? { homeTeamId: String(match.homeTeamId), awayTeamId: String(match.awayTeamId), date: match.date.slice(0, 10),
        time: formatTime(match.date), location: match.location, homeGoals: String(match.homeGoals ?? ''),
        awayGoals: String(match.awayGoals ?? ''), callupPublished: match.callupPublished }
    : { homeTeamId: String(OWN_TEAM_ID), awayTeamId: String(teams.find((t) => t.id !== OWN_TEAM_ID)?.id ?? ''),
        date: '', time: '16:00', location: teams.find((t) => t.id === OWN_TEAM_ID)?.stadium ?? '',
        homeGoals: '', awayGoals: '', callupPublished: false }))

  const change = (e) => {
    const { name, type, value, checked } = e.target
    setValues((v) => ({ ...v, [name]: type === 'checkbox' ? checked : value }))
  }
  const field = (name) => ({ name, id: `m-${name}`, value: values[name], onChange: change, error: fieldErrors[name] })

  // La API guarda fecha y hora juntas ('2026-12-08T16:00'); el formulario las pide por separado.
  const body = {
    date: `${values.date}T${values.time}`, location: values.location.trim(),
    homeTeamId: Number(values.homeTeamId), awayTeamId: Number(values.awayTeamId),
    homeGoals: numberOrNull(values.homeGoals), awayGoals: numberOrNull(values.awayGoals), callupPublished: values.callupPublished,
  }
  // Comprobaciones que no se pueden escribir con atributos HTML (las mismas que el validador del servidor).
  const check = () => {
    const errors = []
    if (body.homeTeamId === body.awayTeamId) errors.push({ field: 'awayTeamId', message: 'A team cannot play against itself' })
    if ((body.homeGoals === null) !== (body.awayGoals === null)) errors.push({ field: 'awayGoals', message: 'Fill in both goals or leave both empty' })
    return errors
  }
  // Las listas de equipos salen de la API (GET /api/teams), no están escritas en el cliente.
  const teamOptions = teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)

  return (
    <Dialog titleId="match-dialog-title" onClose={onClose}>
      <form className="dialog__body" noValidate onSubmit={(e) => submit(e, {
        check,
        request: () => (match ? api.put(`/api/matches/${match.id}`, body) : api.post('/api/matches', body)),
        onSuccess: onSaved,
      })}>
        <h2 id="match-dialog-title" className="dialog__title">{match ? 'Edit match' : 'New match'}</h2>
        <div className="field-row">
          <Field as="select" label="Home team" required {...field('homeTeamId')}>{teamOptions}</Field>
          <Field as="select" label="Away team" required {...field('awayTeamId')}>{teamOptions}</Field>
        </div>
        <div className="field-row">
          {/* El servidor devuelve los errores de fecha en el campo "date" (fecha + hora) */}
          <Field label="Date" type="date" required {...field('date')} />
          <Field label="Kick-off" type="time" required {...field('time')} />
        </div>
        <Field label="Location" required maxLength={100} {...field('location')} />
        <div className="field-row">
          <Field label="Home goals" type="number" min={0} max={50} step={1} {...field('homeGoals')} />
          <Field label="Away goals" type="number" min={0} max={50} step={1} {...field('awayGoals')} />
        </div>
        <p className="field__hint">Leave both goals empty for an upcoming match.</p>
        <Field type="checkbox" label="Call-up published" name="callupPublished" id="m-published"
          checked={values.callupPublished} onChange={change} error={fieldErrors.callupPublished} />
        <FormMessage error={formError} />
        <div className="dialog__actions">
          <button type="button" className="btn--outline" onClick={onClose}>Cancel</button>
          <button type="submit" disabled={submitting}>{submitting ? 'Saving…' : 'Save match'}</button>
        </div>
      </form>
    </Dialog>
  )
}

// ---------- Admin: diálogo de equipo ----------
function TeamDialog({ team, onClose, onSaved }) {
  const { submit, submitting, fieldErrors, formError } = useSubmit()
  const [values, setValues] = useState({ name: team?.name ?? '', stadium: team?.stadium ?? '', creationDate: team?.creationDate ?? '' })
  const change = (e) => setValues((v) => ({ ...v, [e.target.name]: e.target.value }))
  const field = (name) => ({ name, id: `t-${name}`, value: values[name], onChange: change, error: fieldErrors[name] })
  const body = { name: values.name.trim(), stadium: values.stadium.trim(), creationDate: values.creationDate }

  return (
    <Dialog titleId="team-dialog-title" className="dialog--narrow" onClose={onClose}>
      <form className="dialog__body" noValidate onSubmit={(e) => submit(e, {
        check: () => (body.creationDate > todayStr() ? [{ field: 'creationDate', message: 'Cannot be in the future' }] : []),
        request: () => (team ? api.put(`/api/teams/${team.id}`, body) : api.post('/api/teams', body)),
        onSuccess: onSaved,
      })}>
        <h2 id="team-dialog-title" className="dialog__title">{team ? 'Edit team' : 'New team'}</h2>
        <Field label="Name" required maxLength={60} {...field('name')} />
        <Field label="Stadium" required maxLength={100} {...field('stadium')} />
        <Field label="Founded on" type="date" required {...field('creationDate')} />
        <FormMessage error={formError} />
        <div className="dialog__actions">
          <button type="button" className="btn--outline" onClick={onClose}>Cancel</button>
          <button type="submit" disabled={submitting}>{submitting ? 'Saving…' : 'Save team'}</button>
        </div>
      </form>
    </Dialog>
  )
}

// ---------- Admin: convocatoria ----------
// Dos componentes: CallupDialog CARGA los datos (jugadores + convocatoria guardada) y, cuando llegan,
// pinta CallupEditor, que guarda la selección en su estado partiendo de lo guardado.
// (Así no hace falta un useEffect para "copiar" los datos al estado cuando llegan.)
const countRole = (sel, role) => Object.values(sel).filter((r) => r === role).length

function CallupEditor({ match: initialMatch, players, saved: initialSaved, onClose }) {
  const [match, setMatch] = useState(initialMatch)        // cambia al publicar/despublicar
  const [saved, setSaved] = useState(initialSaved)        // { playerId: role } guardado en el servidor
  const [sel, setSel] = useState(initialSaved)            // { playerId: role } lo que se ve en pantalla
  const [msg, setMsg] = useState({ error: '', success: '' })
  const [busy, setBusy] = useState(false)

  // Valores DERIVADOS del estado (se recalculan en cada render, no se guardan)
  const starters = countRole(sel, 'starter')
  const subs = countRole(sel, 'substitute')
  const ready = starters === 11 && starters + subs <= 20
  const dirty = JSON.stringify(Object.entries(sel).sort()) !== JSON.stringify(Object.entries(saved).sort())
  const savedStarters = countRole(saved, 'starter')

  function choose(playerId, role) {
    setSel((s) => {
      const next = { ...s }
      if (role) next[playerId] = role
      else delete next[playerId]
      return next
    })
    setMsg({ error: '', success: '' })
  }

  async function save() {
    setBusy(true)
    try {
      const body = { players: Object.entries(sel).map(([playerId, role]) => ({ playerId: Number(playerId), role })) }
      await api.put(`/api/matches/${match.id}/callup`, body)
      setSaved(sel)
      setMsg({ error: '', success: 'Call-up saved.' })
    } catch (err) {
      setMsg({ error: err.message, success: '' })
    } finally { setBusy(false) }
  }

  // Publicar = PUT del partido completo con callupPublished cambiado.
  async function togglePublished() {
    setBusy(true)
    try {
      const updated = await api.put(`/api/matches/${match.id}`, { ...matchBody(match), callupPublished: !match.callupPublished })
      setMatch(updated)
      setMsg({ error: '', success: updated.callupPublished ? 'Call-up published: fans can see it now.' : 'Call-up unpublished.' })
    } catch (err) {
      setMsg({ error: err.message, success: '' })
    } finally { setBusy(false) }
  }

  return (
    <>
      <p className={`callup-counter${ready ? ' is-ready' : ''}`} role="status" aria-live="polite">
        Starters {starters}/11 · Substitutes {subs} · Total {starters + subs}/20
      </p>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Squad players">
        <table className="simple-table">
          <thead><tr><th scope="col">Player</th><th scope="col">Position</th><th scope="col">Call-up</th></tr></thead>
          <tbody>
            {players.map((p) => (
              <tr key={p.id} className={p.injured ? 'is-injured' : ''}>
                <td>{p.shirtNumber ? `#${p.shirtNumber} ` : ''}{p.name}{p.injured && <> <span className="badge badge--injured">Injured</span></>}</td>
                <td>{capitalize(p.position)}</td>
                <td>
                  <select aria-label={`Call-up role of ${p.name}`} value={sel[p.id] ?? ''} onChange={(e) => choose(p.id, e.target.value)}>
                    <option value="">Not called up</option>
                    {/* Un lesionado no puede ser titular (el servidor también lo comprueba) */}
                    <option value="starter" disabled={p.injured}>Starter</option>
                    <option value="substitute">Substitute</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <FormMessage error={msg.error} success={msg.success} />
      <div className="dialog__actions">
        <button type="button" className="btn--outline" onClick={onClose}>Close</button>
        <button type="button" className="btn--outline" disabled={busy || (!match.callupPublished && (dirty || savedStarters !== 11))}
          title={!match.callupPublished && dirty ? 'Save the call-up before publishing' : undefined} onClick={togglePublished}>
          {match.callupPublished ? 'Unpublish call-up' : 'Publish call-up'}
        </button>
        <button type="button" disabled={busy || !ready || !dirty} onClick={save}>Save call-up</button>
      </div>
    </>
  )
}

function CallupDialog({ match, onClose }) {
  const players = useFetch('/api/players?sort=shirtNumber')
  const current = useFetch(`/api/matches/${match.id}/callup`)
  const loaded = players.data && current.data

  return (
    <Dialog titleId="callup-title" onClose={onClose}>
      <div className="dialog__body">
        <h2 id="callup-title" className="dialog__title">Call-up</h2>
        <p className="card__meta">{match.homeTeam.name} vs {match.awayTeam.name} · {formatDate(match.date)} {formatTime(match.date)}</p>
        {loaded ? (
          <CallupEditor match={match} players={players.data.filter((p) => p.teamId === OWN_TEAM_ID)}
            saved={Object.fromEntries(current.data.map((p) => [p.playerId, p.role]))} onClose={onClose} />
        ) : (
          <>
            <Status loading={players.loading || current.loading} error={players.error ?? current.error} />
            <div className="dialog__actions">
              <button type="button" className="btn--outline" onClick={onClose}>Close</button>
            </div>
          </>
        )}
      </div>
    </Dialog>
  )
}

// =====================================================================================
// Página
// =====================================================================================
export default function Season() {
  const { hasRole } = useAuth()
  const isAdmin = hasRole('admin')

  const upcoming = useFetch('/api/matches' + query({ status: 'upcoming', teamId: OWN_TEAM_ID }))
  const played = useFetch('/api/matches' + query({ status: 'played', teamId: OWN_TEAM_ID, limit: 6 }))
  const standings = useFetch('/api/standings')
  const teams = useFetch('/api/teams')

  // Diálogos abiertos (undefined = cerrado · null = nuevo · objeto = editar)
  const [editingMatch, setEditingMatch] = useState(undefined)
  const [editingTeam, setEditingTeam] = useState(undefined)
  const [callupMatch, setCallupMatch] = useState(null)
  // Errores al borrar (p. ej. 409: el equipo todavía tiene partidos), en la sección correspondiente
  const [errors, setErrors] = useState({ fixtures: null, results: null, teams: null })

  // version: al cambiar, las tarjetas de partidos se crean de nuevo y vuelven a pedir su convocatoria.
  const [version, setVersion] = useState(0)
  const refreshMatches = () => { upcoming.reload(); played.reload(); standings.reload(); setVersion((v) => v + 1) }
  const refreshAll = () => { refreshMatches(); teams.reload() }

  async function remove(path, question, section) {
    if (!confirm(question)) return
    setErrors({ fixtures: null, results: null, teams: null })
    try {
      await api.del(path)
      refreshAll()
    } catch (err) {
      setErrors((e) => ({ ...e, [section]: err }))
    }
  }

  const actionsFor = (m, section, withCallup) => isAdmin && (
    <MatchActions onCallup={withCallup ? () => setCallupMatch(m) : null} onEdit={() => setEditingMatch(m)}
      onDelete={() => remove(`/api/matches/${m.id}`, `Delete ${m.homeTeam.name} vs ${m.awayTeam.name}?`, section)} />
  )

  return (
    <>
      <PageHero eyebrow="University League" title="Season"
        lead="Fixtures, call-ups, results and league standings — follow every matchday with CUNEF FC." />

      <section className="section" aria-labelledby="fixtures-title">
        <div className="container">
          <header className="section__header">
            <p className="eyebrow">Don't miss it</p>
            <h2 id="fixtures-title">Upcoming matches</h2>
          </header>
          {isAdmin && (
            <div className="toolbar">
              {/* Se espera a tener los equipos: el formulario los necesita para sus <select> */}
              <button type="button" disabled={!teams.data} onClick={() => setEditingMatch(null)}>New match</button>
            </div>
          )}
          <Status loading={upcoming.loading && !upcoming.data} loadingText="Loading fixtures…" error={upcoming.error ?? errors.fixtures}
            empty={upcoming.data?.length === 0} emptyText="No upcoming matches." />
          <div className="card-grid">
            {upcoming.data?.map((m) => <FixtureCard key={`${m.id}-${version}`} match={m} isAdmin={isAdmin} actions={actionsFor(m, 'fixtures', true)} />)}
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="results-title">
        <div className="container">
          <header className="section__header">
            <p className="eyebrow">Full time</p>
            <h2 id="results-title">Latest results</h2>
          </header>
          <Status loading={played.loading && !played.data} loadingText="Loading results…" error={played.error ?? errors.results}
            empty={played.data?.length === 0} emptyText="No results yet." />
          <div className="card-grid">
            {played.data?.map((m) => <ResultCard key={m.id} match={m} actions={actionsFor(m, 'results', false)} />)}
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="standings-title">
        <div className="container">
          <header className="section__header">
            <p className="eyebrow">Standings</p>
            <h2 id="standings-title">Classification</h2>
            <p className="lead">CUNEF FC&apos;s current position in the university football league.</p>
          </header>
          <Standings rows={standings.data} loading={standings.loading} error={standings.error} />
        </div>
      </section>

      <section className="section" aria-labelledby="teams-title">
        <div className="container">
          <header className="section__header">
            <p className="eyebrow">The league</p>
            <h2 id="teams-title">Teams</h2>
          </header>
          {isAdmin && <div className="toolbar"><button type="button" onClick={() => setEditingTeam(null)}>New team</button></div>}
          <Status loading={teams.loading && !teams.data} loadingText="Loading teams…" error={teams.error ?? errors.teams}
            empty={teams.data?.length === 0} emptyText="No teams yet." />
          <div className="table-wrap" role="region" aria-labelledby="teams-title" tabIndex={0}>
            <table className="simple-table">
              <thead>
                <tr><th scope="col">Team</th><th scope="col">Stadium</th><th scope="col">Founded</th><th scope="col"><span className="visually-hidden">Actions</span></th></tr>
              </thead>
              <tbody>
                {teams.data?.map((t) => (
                  <tr key={t.id} className={t.id === OWN_TEAM_ID ? 'is-cunef' : ''}>
                    <td>{t.name}</td><td>{t.stadium}</td><td>{t.creationDate.slice(0, 4)}</td>
                    <td>
                      {isAdmin && (
                        <div className="card__actions">
                          <button type="button" className="btn--outline btn--small" onClick={() => setEditingTeam(t)}>Edit</button>
                          {/* Nuestro club no se puede borrar */}
                          {t.id !== OWN_TEAM_ID && (
                            <button type="button" className="btn--danger btn--small"
                              onClick={() => remove(`/api/teams/${t.id}`, `Delete ${t.name}?`, 'teams')}>Delete</button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {editingMatch !== undefined && teams.data && (
        <MatchDialog key={editingMatch?.id ?? 'new'} match={editingMatch} teams={teams.data}
          onClose={() => setEditingMatch(undefined)} onSaved={() => { setEditingMatch(undefined); refreshMatches() }} />
      )}
      {editingTeam !== undefined && (
        <TeamDialog key={editingTeam?.id ?? 'new'} team={editingTeam}
          onClose={() => setEditingTeam(undefined)} onSaved={() => { setEditingTeam(undefined); refreshAll() }} />
      )}
      {/* Al cerrar la convocatoria recargamos los partidos (puede haber cambiado su estado de publicación) */}
      {callupMatch && <CallupDialog match={callupMatch} onClose={() => { setCallupMatch(null); refreshMatches() }} />}
    </>
  )
}
