import {type KeyboardEvent, useState} from 'react'
import {ChevronDown} from 'lucide-react'
import {useTranslation} from 'react-i18next'
import type {Tag} from '@/api/expenses'
import {TagBadge} from '@/components/TagBadge'
import {Button} from '@/components/ui/button'
import {Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger} from '@/components/ui/dialog'
import {Input} from '@/components/ui/input'
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from '@/components/ui/select'

interface TagPickerProps {
  id: string
  value: string
  tags: Tag[]
  onChange: (name: string) => void
}

// Radix Select rejects an empty item value; tag names are trimmed, so none can be a single space.
const NO_TAG = ' '

const sameName = (a: string, b: string) => a.toLocaleLowerCase() === b.toLocaleLowerCase()

export function TagPicker({id, value, tags, onChange}: TagPickerProps) {
  const {t} = useTranslation()
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')

  const name = typed.trim()
  const listed = (wanted: string) => tags.find((tag) => sameName(tag.name, wanted))
  const colorOf = (wanted: string) => listed(wanted)?.color
  const unsaved = value !== '' && !listed(value) ? [value] : []
  const options = [...tags.map((tag) => tag.name), ...unsaved]

  const onOpenChange = (next: boolean) => {
    setOpen(next)
    if (next) setTyped('')
  }

  const pick = (picked: string) => {
    onChange(picked)
    setOpen(false)
  }

  const addTag = () => {
    if (name !== '') pick(listed(name)?.name ?? name)
  }

  const onNewTagKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) addTag()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <button
          type="button"
          id={id}
          aria-describedby={`${id}-value`}
          className="flex h-11 w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-input bg-card px-3.5 text-base shadow-xs transition-[color,box-shadow] outline-none hover:border-muted-foreground focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/20 md:text-sm"
        >
          <span id={`${id}-value`} className="flex min-w-0">
            {value ? (
              <TagBadge name={value} color={colorOf(value)} />
            ) : (
              <span className="truncate text-muted-foreground">{t('tagPicker.placeholder')}</span>
            )}
          </span>
          <ChevronDown aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="gap-4 p-5 sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{t('tagPicker.title')}</DialogTitle>
        </DialogHeader>
        <Select
          value={value === '' ? NO_TAG : (listed(value)?.name ?? value)}
          onValueChange={(picked) => pick(picked === NO_TAG ? '' : picked)}
        >
          <SelectTrigger aria-label={t('tagPicker.title')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_TAG}>
              <span className="text-muted-foreground">{t('tagPicker.none')}</span>
            </SelectItem>
            {options.map((option) => (
              <SelectItem key={option} value={option}>
                <TagBadge name={option} color={colorOf(option)} />
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex gap-2">
          <Input
            aria-label={t('tagPicker.newTag')}
            placeholder={t('tagPicker.newTag')}
            className="min-w-0 rounded-lg"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={onNewTagKeyDown}
            autoComplete="off"
            enterKeyHint="done"
          />
          <Button type="button" variant="outline" className="h-11" disabled={name === ''} onClick={addTag}>
            {t('tagPicker.add')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
