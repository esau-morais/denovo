import type { UiLang } from './index.ts'

type Said = Record<UiLang, string>
/** `date` is the day it goes live in São Paulo, as `2026-12-25`. Until then it is null, and the deploy stops. */
export type Entry = { id: string; date: string | null; title: Said; text: Said }

export const ABOUT: Said = {
  en: 'What changed on denovo for players, newest first, with the day each change went live.',
  'pt-BR': 'O que mudou no denovo para quem joga, do mais novo ao mais antigo, com o dia de cada novidade.',
}

const changelog: Entry[] = [
  {
    id: 'next-time',
    date: '2026-12-25',
    title: {
      en: 'Agreeing on the next game is easier',
      'pt-BR': 'Ficou mais fácil marcar o próximo jogo',
    },
    text: {
      en: 'After you both said yes, the duo page used to show up to nine links. Now it suggests one time, and "Another time" opens a calendar where you pick the day and the hour.',
      'pt-BR':
        'Depois que os dois topavam, a página do duo mostrava até nove links. Agora ela sugere um horário só, e "Outro horário" abre um calendário para você escolher o dia e a hora.',
    },
  },
  {
    id: 'accept-in-view',
    date: '2026-12-25',
    title: {
      en: '"Accept" stays on the screen',
      'pt-BR': '"Aceitar" não some mais da tela',
    },
    text: {
      en: 'When we found a player with a lot to show, you had to scroll down to "Accept" while the seconds ran out. Now "Accept", "Skip" and the countdown are always in view.',
      'pt-BR':
        'Quando o jogador encontrado tinha muita informação, você precisava rolar até "Aceitar" enquanto o tempo acabava. Agora "Aceitar", "Pular" e a contagem ficam sempre à vista.',
    },
  },
  {
    id: 'answers-first',
    date: '2026-12-25',
    title: {
      en: 'Duos that need your answer come first',
      'pt-BR': 'Duos que precisam da sua resposta vêm primeiro',
    },
    text: {
      en: 'A long list of duos used to push "Find a duo" far down the home page. Now the list is short, the ones that need your answer are at the top, and "Show all" opens the rest.',
      'pt-BR':
        'Uma lista longa de duos empurrava "Achar um duo" lá para baixo na página inicial. Agora a lista é curta, os que precisam da sua resposta ficam no topo e "Ver tudo" abre o resto.',
    },
  },
]
export default changelog

export function liveDays(entries = changelog) {
  const days = new Map<string, Entry[]>()
  for (const entry of entries) if (entry.date) days.set(entry.date, [...(days.get(entry.date) ?? []), entry])
  return [...days].sort(([a], [b]) => b.localeCompare(a))
}

/** The page and its plain HTML show the same date to everyone, so it does not follow the browser. */
export const dayName = (date: string, lang: UiLang) =>
  new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang, { dateStyle: 'long', timeZone: 'UTC' }).format(
    new Date(date),
  )
