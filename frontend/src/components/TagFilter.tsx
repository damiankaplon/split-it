import {useTranslation} from 'react-i18next'
import type {Tag} from '@/api/expenses'
import {TagDot} from '@/components/TagDot'
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from '@/components/ui/select'

const EVERY_TAG_VALUE = 'every-tag'
const NAMED_TAG_PREFIX = 'named:'
const namedTagValue = (name: string) => NAMED_TAG_PREFIX + name

export function TagFilter({
  tags,
  value,
  onChange,
}: {
  tags: Tag[]
  value: string | null
  onChange: (tag: string | null) => void
}) {
  const {t} = useTranslation()
  return (
    <Select
      value={value === null ? EVERY_TAG_VALUE : namedTagValue(value)}
      onValueChange={(next) => onChange(next === EVERY_TAG_VALUE ? null : next.slice(NAMED_TAG_PREFIX.length))}
    >
      <SelectTrigger aria-label={t('project.filterByTag')} className="max-w-sm">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={EVERY_TAG_VALUE}>{t('project.allTags')}</SelectItem>
        {tags.map(({name, color}) => (
          <SelectItem key={name} value={namedTagValue(name)}>
            <TagDot color={color} />
            <span className="truncate">{name}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
