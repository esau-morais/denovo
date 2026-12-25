import { useMutation } from '@tanstack/react-query'
import type { Game } from '../../shared/games.ts'
import { refreshMe } from '../account/me.ts'
import { api } from '../lib/api.ts'
import { changePrefs } from '../player/prefs.ts'
import { focusSoon } from '../ui/focusSoon.ts'

export const useDropSearch = () =>
  useMutation({
    mutationFn: (game: Game) => api(`/search/${game}`, {}, 'DELETE'),
    onSuccess: async () => {
      changePrefs({ text: '' })
      try {
        sessionStorage.removeItem('found')
      } catch {}
      await refreshMe()
      focusSoon('all-plans', 'plans', 'start')
    },
  })
