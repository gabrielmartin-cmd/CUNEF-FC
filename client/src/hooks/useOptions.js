// hooks/useOptions.js — [P2 · Parte C] las listas de los <select>, pedidas a GET /api/options.
//   const options = useOptions()
//   options.positions -> [{ value: 'goalkeeper', label: 'Goalkeeper' }, ...]
// Mientras llegan, cada lista es [] (el <select> sale vacío un instante en vez de romper la página).
import { useFetch } from './useFetch.js'

const EMPTY = {
  positions: [], trainingTypes: [], attendanceStatuses: [], matchStatuses: [],
  callupRoles: [], injuredStates: [], playerSorts: [],
}

export function useOptions() {
  const { data } = useFetch('/api/options')
  return data ?? EMPTY
}
