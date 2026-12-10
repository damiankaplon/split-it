import {useEffect, useEffectEvent, useState} from 'react'
import type {SuggestedTag, TagSuggestion} from '@/api/expenses'

export type SuggestTags = (titles: string[]) => Promise<TagSuggestion[]>

const MIN_TITLE_LENGTH = 3
const TYPING_PAUSE_MS = 300

export function useSuggestedTag(title: string, suggestTags: SuggestTags | null): SuggestedTag | null {
  const query = title.trim()
  const asking = suggestTags !== null && query.length >= MIN_TITLE_LENGTH
  const [answer, setAnswer] = useState<TagSuggestion | null>(null)
  const suggestTag = useEffectEvent(async (title: string) => (await suggestTags?.([title]))?.[0] ?? null)

  useEffect(() => {
    if (!asking) return
    let cancelled = false
    const timeout = setTimeout(() => {
      suggestTag(query).then(
        (suggestion) => {
          if (!cancelled) setAnswer(suggestion)
        },
        () => undefined,
      )
    }, TYPING_PAUSE_MS)
    return () => {
      cancelled = true
      clearTimeout(timeout)
    }
  }, [query, asking])

  if (!asking || answer === null) return null
  const answeredTitleStillBeingTyped = query.startsWith(answer.title) || answer.title.startsWith(query)
  return answeredTitleStillBeingTyped ? answer.tag : null
}
