// =====================================================================================
// hooks/useFetch.js — [P2 · Parte C] HOOK PROPIO para cargar datos de la API (el "hook nuevo" de la Parte D).
// =====================================================================================
//   const { data, loading, error, reload } = useFetch('/api/players' + query({ search }));
//
// Por qué lo creamos: TODAS las páginas repiten lo mismo al cargar una lista:
//   const [data, setData] = useState(null);
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState(null);
//   useEffect(() => { ...fetch, setData, setError, setLoading... }, [url]);
// Son ~15 líneas por lista. Con useFetch son UNA, y los tres estados (cargando / error / datos) se gestionan
// igual en toda la app. En la Práctica 1 esto lo hacía la función loadList() de public/js/ui.js.
//
// Cómo funciona:
//   - useEffect con la URL como dependencia: se vuelve a pedir CADA VEZ que cambia. Así, cuando el usuario
//     cambia un filtro, la URL cambia ('?position=forward') y la lista se recarga sola.
//   - path = null -> no pide nada (útil para esperar a tener un dato antes de pedir otro).
//   - reload() -> vuelve a pedir la misma URL (p. ej. después de crear o borrar un elemento).
//   - "Carrera" de peticiones: si el usuario escribe rápido en el buscador, salen varias peticiones y
//     pueden volver DESORDENADAS. La variable `active` hace que solo se guarde la respuesta de la ÚLTIMA.
//
// "loading" NO se guarda en el estado: se DEDUCE. Guardamos cada resultado junto a la petición que lo
// produjo (`key`). Si la petición actual no coincide con la del último resultado, es que está cargando.
// (Primera versión: setLoading(true) dentro del useEffect. El linter avisó de que eso provoca un render
// extra cada vez — "set-state-in-effect" — y React recomienda derivar el valor en vez de guardarlo.)
// =====================================================================================
import { useCallback, useEffect, useState } from 'react'
import { api } from '../api.js'

export function useFetch(path) {
  // Contador que solo sirve para forzar una recarga: al cambiarlo, cambia `key` y el efecto se repite.
  const [reloadCount, setReloadCount] = useState(0)
  // El último resultado que llegó, con la petición (key) a la que pertenece.
  const [result, setResult] = useState({ key: null, data: null, error: null })

  // Identificador de "la petición que queremos AHORA": la URL + cuántas veces se ha pedido recargar.
  const key = path === null ? null : `${path}#${reloadCount}`

  useEffect(() => {
    if (key === null) return
    let active = true
    // setResult solo se llama cuando LLEGA la respuesta (en el .then/.catch), nunca al empezar.
    api.get(path)
      .then((data) => { if (active) setResult({ key, data, error: null }) })
      .catch((error) => { if (active) setResult({ key, data: null, error }) })
    // CLEANUP: React lo ejecuta antes de volver a lanzar el efecto (o al salir de la página).
    // Marca la petición anterior como "ya no me interesa", para que su respuesta no pise a la nueva.
    return () => { active = false }
  }, [key, path])

  const reload = useCallback(() => setReloadCount((n) => n + 1), [])

  return {
    // Mientras carga una petición nueva se siguen devolviendo los datos ANTERIORES: así la lista no
    // "parpadea" (desaparece y vuelve) cada vez que se escribe una letra en el buscador.
    data: result.data,
    loading: key !== null && result.key !== key,
    error: result.key === key ? result.error : null,
    reload,
  }
}
