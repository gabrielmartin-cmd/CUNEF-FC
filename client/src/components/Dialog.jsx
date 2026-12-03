// =====================================================================================
// components/Dialog.jsx — [P2 · Parte C] ventana modal con el <dialog> nativo del navegador.
// =====================================================================================
// En la P1 cada página tenía su <dialog> en el HTML y lo abríamos con dialog.showModal().
// En React lo hacemos así: el diálogo existe SOLO mientras está abierto (renderizado condicional):
//
//   {editing && <Dialog titleId="player-dialog-title" onClose={() => setEditing(null)}>...</Dialog>}
//
// - useRef: nos da el elemento <dialog> real del DOM para poder llamar a showModal().
// - useEffect con []: al aparecer, lo abre como modal (fondo oscuro, foco dentro, Esc para cerrar).
// - Tecla Esc: el navegador lanza el evento "cancel"; lo frenamos y avisamos al padre con onClose(),
//   para que sea React (el estado del padre) quien decida quitarlo.
// =====================================================================================
import { useEffect, useRef } from 'react'

export default function Dialog({ titleId, className = '', onClose, children }) {
  const ref = useRef(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog.open) dialog.showModal()
    // Cleanup al desaparecer. (En desarrollo, StrictMode monta-desmonta-monta cada componente para
    // detectar errores: por eso comprobamos dialog.open antes de abrir y de cerrar.)
    return () => { if (dialog.open) dialog.close() }
  }, [])

  return (
    <dialog ref={ref} className={`dialog ${className}`} aria-labelledby={titleId}
      onCancel={(e) => { e.preventDefault(); onClose() }}>
      {children}
    </dialog>
  )
}
