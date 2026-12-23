import { useEffect, useState } from 'react'
import { getTokens } from './api'
import type { Area } from './api'

/** True while a token for the given area is stored; reacts to login/logout. */
export function useAuthed(area: Area): boolean {
  const [authed, setAuthed] = useState(() => getTokens(area) !== null)
  useEffect(() => {
    const sync = () => setAuthed(getTokens(area) !== null)
    window.addEventListener('menugo-auth', sync)
    return () => window.removeEventListener('menugo-auth', sync)
  }, [area])
  return authed
}
