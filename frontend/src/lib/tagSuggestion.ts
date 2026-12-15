import {keepPreviousData, skipToken, useQuery} from '@tanstack/react-query'
import {type SuggestedTag, suggestTags, type TagSuggestion} from '@/api/expenses'
import {suggestPersonalTags} from '@/api/personal'
import {type QueryKeyPrefix, queryKeys} from '@/api/queryKeys'
import {useDebouncedValue} from '@/lib/useDebouncedValue'

/** Asks which of the existing tags fits each title, among one project's tags or the personal ones. */
export interface TagSuggester {
  /** Where the tags live; suggestions are cached under it. */
  queryKey: QueryKeyPrefix
  suggest: (titles: string[]) => Promise<TagSuggestion[]>
}

export const projectTagSuggester = (projectId: string): TagSuggester => ({
  queryKey: queryKeys.project.all(projectId),
  suggest: (titles) => suggestTags(projectId, titles),
})

export const PERSONAL_TAG_SUGGESTER: TagSuggester = {
  queryKey: queryKeys.personal.all,
  suggest: suggestPersonalTags,
}

const MIN_TITLE_LENGTH = 3
const TYPING_PAUSE_MS = 300

export function useSuggestedTag(title: string, suggester: TagSuggester | null): SuggestedTag | null {
  const typed = title.trim()
  const asked = useDebouncedValue(typed, TYPING_PAUSE_MS)
  const {data: answer} = useQuery({
    queryKey: [...(suggester?.queryKey ?? []), 'tagSuggestion', asked],
    queryFn:
      suggester !== null && asked.length >= MIN_TITLE_LENGTH
        ? async () => (await suggester.suggest([asked]))[0] ?? null
        : skipToken,
    placeholderData: keepPreviousData,
  })

  if (suggester === null || typed.length < MIN_TITLE_LENGTH || !answer) return null
  const answeredTitleStillBeingTyped = typed.startsWith(answer.title) || answer.title.startsWith(typed)
  return answeredTitleStillBeingTyped ? answer.tag : null
}
