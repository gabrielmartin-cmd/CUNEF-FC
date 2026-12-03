// utils/format.js — [P2 · Parte C] formato de fechas y textos. Copiado de la sección "Formato" de
// public/js/ui.js (Práctica 1): son funciones de JavaScript normal, sirven igual en React.

// Nuestro club (mismo valor que OWN_TEAM_ID del backend, src/config.js).
export const OWN_TEAM_ID = 1

// 'YYYY-MM-DD' o 'YYYY-MM-DDTHH:MM' -> Date en hora LOCAL (new Date('2026-10-29') la leería como UTC)
export function parseLocal(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(s || '')
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) : new Date(NaN)
}

export const formatDate = (s, opts = { year: 'numeric', month: 'long', day: 'numeric' }) =>
  parseLocal(s).toLocaleDateString('en-US', opts)

// '2026-12-08T16:00' -> '16:00'
export const formatTime = (s) => (/T(\d{2}:\d{2})/.exec(s || '') || [])[1] || ''

export const capitalize = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '')

const pad = (n) => String(n).padStart(2, '0')
// Date -> 'YYYY-MM-DD' (en hora local)
export const toDateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const todayStr = () => toDateStr(new Date())

// Valor de un <input type="number"> (siempre llega como TEXTO) -> número, o null si está vacío.
// Lo que no sea un número se deja tal cual para que lo rechace el servidor con su mensaje.
export const numberOrNull = (text) => {
  const t = String(text ?? '').trim()
  if (t === '') return null
  const n = Number(t)
  return Number.isNaN(n) ? t : n
}
