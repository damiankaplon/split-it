import {type KeyboardEvent, type ReactNode, useState} from 'react'
import {Check, ChevronDown, Plus} from 'lucide-react'
import {useTranslation} from 'react-i18next'
import type {Tag} from '@/api/expenses'
import {TagBadge} from '@/components/TagBadge'
import {Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger} from '@/components/ui/dialog'
import {Input} from '@/components/ui/input'

interface TagPickerProps {
  id: string
  value: string
  tags: Tag[]
  onChange: (name: string) => void
}

const sameName = (a: string, b: string) => a.toLocaleLowerCase() === b.toLocaleLowerCase()

export function TagPicker({id, value, tags, onChange}: TagPickerProps) {
  const {t} = useTranslation()
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')

  const name = typed.trim()
  const matching = tags.filter((tag) => tag.name.toLocaleLowerCase().includes(name.toLocaleLowerCase()))
  const existing = tags.find((tag) => sameName(tag.name, name))
  const colorOf = (wanted: string) => tags.find((tag) => sameName(tag.name, wanted))?.color

  const onOpenChange = (next: boolean) => {
    setOpen(next)
    if (next) setTyped('')
  }

  const pick = (picked: string) => {
    onChange(picked)
    setOpen(false)
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
    if (name !== '') pick(existing?.name ?? name)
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
        <Input
          aria-label={t('tagPicker.search')}
          placeholder={t('tagPicker.search')}
          className="rounded-lg"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          onKeyDown={onKeyDown}
          autoComplete="off"
          enterKeyHint="done"
        />
        <ul className="-mx-1.5 flex max-h-[min(18rem,40dvh)] min-w-0 flex-col overflow-y-auto">
          {name !== '' && !existing && (
            <Option onPick={() => pick(name)}>
              <Plus aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              <span className="truncate">{t('tagPicker.create', {name})}</span>
            </Option>
          )}
          {matching.map((tag) => {
            const selected = sameName(tag.name, value)
            return (
              <Option key={tag.name} selected={selected} onPick={() => pick(tag.name)}>
                <TagBadge name={tag.name} color={tag.color} />
                {selected && <Check aria-hidden className="ml-auto size-4 shrink-0" />}
              </Option>
            )
          })}
          {name === '' && value !== '' && (
            <Option onPick={() => pick('')}>
              <span className="text-muted-foreground">{t('tagPicker.none')}</span>
            </Option>
          )}
        </ul>
        {tags.length === 0 && name === '' && (
          <p className="text-[13px] text-muted-foreground">{t('tagPicker.empty')}</p>
        )}
      </DialogContent>
    </Dialog>
  )
}

function Option({selected, onPick, children}: {selected?: boolean; onPick: () => void; children: ReactNode}) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={selected}
        className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm outline-none hover:bg-accent focus-visible:bg-accent"
        onClick={onPick}
      >
        {children}
      </button>
    </li>
  )
}
