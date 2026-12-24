import { queryOptions } from '@tanstack/react-query'
import { currentText, UI_LANGS, type UiLang } from '../i18n/index.ts'
import { queryClient } from '../lib/query.ts'

export const legalQuery = (lang: UiLang) =>
  queryOptions({ queryKey: ['legal', lang], queryFn: async () => (await UI_LANGS[lang].legal()).default })

export const loadLegal = () => queryClient.prefetchQuery(legalQuery(currentText().lang))
