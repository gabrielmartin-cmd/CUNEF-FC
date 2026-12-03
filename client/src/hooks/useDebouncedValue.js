// hooks/useDebouncedValue.js — [P2 · Parte C] HOOK PROPIO: "espera a que el usuario deje de escribir".
//
//   const [search, setSearch] = useState('')
//   const debouncedSearch = useDebouncedValue(search, 300)
//   useFetch('/api/players' + query({ search: debouncedSearch }))
//
// Sin esto, escribir "Capi" lanzaría 4 peticiones (C, Ca, Cap, Capi). Con esto, solo una, 300 ms después
// de la última tecla. En la Práctica 1 era un setTimeout/clearTimeout dentro del listener del buscador.
import { useEffect, useState } from 'react'

export function useDebouncedValue(value, delay = 300) {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    // Si `value` cambia antes de 300 ms (otra tecla), React ejecuta este cleanup: cancela el temporizador
    // anterior y empieza a contar de nuevo.
    return () => clearTimeout(timer)
  }, [value, delay])

  return debounced
}
