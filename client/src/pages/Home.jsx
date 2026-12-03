// =====================================================================================
// pages/Home.jsx — [P2 · Parte C] página de inicio. Sustituye a public/index.html + js/home.js.
// =====================================================================================
// Tres peticiones INDEPENDIENTES, cada una con su useFetch (se lanzan a la vez y cada bloque muestra
// su propio estado de carga/error):
//   GET /api/teams/1                                    -> estadio y año de fundación
//   GET /api/matches?status=upcoming&teamId=1&limit=1   -> próximo partido
//   GET /api/players/stats                              -> "Squad at a glance" (calculado en SQL, Parte A)
// En la P1 eran tres funciones async que escribían en el DOM con replaceChildren(); aquí el JSX
// "describe" lo que se ve y React lo actualiza cuando llegan los datos.
// =====================================================================================
import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { query } from '../api.js'
import { useFetch } from '../hooks/useFetch.js'
import Status from '../components/Status.jsx'
import ContactCta from '../components/ContactCta.jsx'
import { formatDate, formatTime, OWN_TEAM_ID } from '../utils/format.js'

// Iconos SVG del panel de información (copiados de index.html; en JSX los atributos con guion van en camelCase).
const ICONS = {
  match: <><path d="M4 21V4" /><path d="M4 4h13l-2 4 2 4H4" /></>,
  stadium: <><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></>,
  founded: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 11h18" /></>,
  email: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
}

function InfoItem({ icon, term, children }) {
  return (
    <div className="info-list__item">
      <svg className="info-list__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[icon]}</svg>
      <div>
        <dt>{term}</dt>
        <dd>{children}</dd>
      </div>
    </div>
  )
}

function StatCard({ title, value, unit, note }) {
  return (
    <article className="stat-card card">
      <h3>{title}</h3>
      <p className="stat-card__value">{value}<span>{unit}</span></p>
      {note && <p className="stat-card__player">{note}</p>}
    </article>
  )
}

function NextMatch() {
  const { data, loading, error } = useFetch('/api/matches' + query({ status: 'upcoming', teamId: OWN_TEAM_ID, limit: 1 }))
  if (loading) return 'Loading…'
  if (error) return 'Unavailable right now'
  const m = data?.[0]
  if (!m) return 'No upcoming matches'
  return (
    <>
      {m.homeTeam.name} vs {m.awayTeam.name}<br />
      <Link to="/season">{formatDate(m.date, { month: 'short', day: 'numeric' })} · {formatTime(m.date)}</Link>
    </>
  )
}

function SquadGlance() {
  const { data: s, loading, error } = useFetch('/api/players/stats')
  return (
    <>
      <Status loading={loading} loadingText="Loading stats…" error={error}
        empty={s?.total === 0} emptyText="No players in the squad yet." />
      {s?.total > 0 && (
        <div className="card-grid">
          <StatCard title="Players" value={s.total} unit="in the squad" note={`${s.available} available · ${s.injured} injured`} />
          <StatCard title="Goals" value={s.totalGoals} unit="scored" note={`${s.averageGoals} per player`} />
          <StatCard title="Top scorer" value={s.leaders.goals?.value ?? 0} unit="goals" note={s.leaders.goals?.name} />
          <StatCard title="Average age" value={s.averageAge} unit="years"
            note={Object.entries(s.byPosition).map(([pos, n]) => `${n} ${pos}s`).join(' · ')} />
        </div>
      )}
    </>
  )
}

export default function Home() {
  // Si falla, se quedan los valores por defecto (los mismos que traía el HTML de la P1).
  const { data: club } = useFetch(`/api/teams/${OWN_TEAM_ID}`)

  // La portada no usa PageHero (tiene su propio diseño), así que el título de la pestaña va aquí.
  useEffect(() => { document.title = 'CUNEF FC — Official website' }, [])

  return (
    <>
      <section className="page-hero page-hero--home" aria-labelledby="page-title">
        <div className="container page-hero__inner">
          <img className="page-hero__crest" src="/LogoCunefFC.PNG" alt="" width="320" height="320" />
          <div className="page-hero__content">
            <p className="eyebrow">Official website</p>
            <h1 id="page-title">CUNEF FC</h1>
            <p className="page-hero__lead">
              The football club of <a href="https://www.cunef.edu">CUNEF University</a>. Fixtures, results, squad and the
              latest from the club, all in one place.
            </p>
            <div className="page-hero__actions">
              <Link className="btn" to="/season">Fixtures &amp; results</Link>
              <Link className="btn btn--ghost" to="/squad">Meet the squad</Link>
            </div>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="about-title">
        <div className="container split">
          <div className="prose">
            <p className="eyebrow">About the club</p>
            <h2 id="about-title">More than a team</h2>
            <p className="lead">
              CUNEF FC represents CUNEF University on the pitch. We are dedicated to promoting sportsmanship, teamwork
              and excellence — both on and off the field.
            </p>
            <ul className="values" aria-label="Club values">
              <li>Sportsmanship</li>
              <li>Teamwork</li>
              <li>Excellence</li>
            </ul>
          </div>

          <aside className="info-panel" aria-labelledby="info-title">
            <h2 id="info-title">Club information</h2>
            <dl className="info-list">
              <InfoItem icon="match" term="Next match"><span aria-live="polite"><NextMatch /></span></InfoItem>
              <InfoItem icon="stadium" term="Stadium">
                <a href="https://maps.app.goo.gl/pkxxNpoLSM8ebfMF9?g_st=iw">{club?.stadium ?? 'Campos de Fútbol Ganapanes'}</a>
              </InfoItem>
              <InfoItem icon="founded" term="Founded">
                <time dateTime={club?.creationDate ?? '2025'}>{club?.creationDate.slice(0, 4) ?? '2025'}</time>
              </InfoItem>
              <InfoItem icon="email" term="Email"><a href="mailto:deportes@cunef.edu">deportes@cunef.edu</a></InfoItem>
            </dl>
          </aside>
        </div>
      </section>

      <section className="section" aria-labelledby="glance-title">
        <div className="container">
          <header className="section__header">
            <p className="eyebrow">Squad at a glance</p>
            <h2 id="glance-title">This season in numbers</h2>
          </header>
          <SquadGlance />
          <p><Link className="btn btn--outline" to="/squad">See the full squad</Link></p>
        </div>
      </section>

      <ContactCta />
    </>
  )
}
