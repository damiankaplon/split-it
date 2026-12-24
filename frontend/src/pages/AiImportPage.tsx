import {type ReactNode, useEffect, useEffectEvent, useState} from 'react'
import {AlertCircle, FileText, Pencil, Trash2, TriangleAlert} from 'lucide-react'
import {useTranslation} from 'react-i18next'
import type {Currency} from '@/api/projects'
import type {RecognizedExpense} from '@/api/recognition'
import {DraftExpenseDialog} from '@/components/DraftExpenseDialog'
import {TagBadge} from '@/components/TagBadge'
import {Alert, AlertTitle} from '@/components/ui/alert'
import {Button} from '@/components/ui/button'
import {Card} from '@/components/ui/card'
import {
  acceptsCurrency,
  type Destination,
  destinationKey,
  type DraftExpense,
  isComplete,
  recognitionErrorKey,
  type RecognizedFile,
  tagOf,
} from '@/lib/aiImport'
import {currencyOf, formatAmount, toMinorUnits} from '@/lib/money'
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from '@/components/ui/select'
import type {TagSuggester} from '@/lib/tagSuggestion'

const DEFAULT_PERSONAL_CURRENCY = 'PLN'
const MAX_SUGGESTED_TITLES = 100

interface Tag {
  name: string
  color: string | null
}

const toDraft = (
  recognized: RecognizedExpense,
  fileIndex: number,
  index: number,
  defaultDestination: Destination,
  defaultCurrency: Currency,
): DraftExpense => {
  // The file's currency when it was recognized, the default one otherwise
  const currency: Currency = recognized.currency ?? defaultCurrency
  const amount = recognized.amount === null ? undefined : toMinorUnits(Number(recognized.amount), currency)
  return {
    key: `${fileIndex}-${index}`,
    fileIndex,
    title: recognized.title ?? '',
    amountInMinorUnits: amount !== undefined && amount > 0 ? amount : undefined,
    currency,
    recognizedCurrency: currency,
    dateTimeLocal: recognized.date === null ? '' : `${recognized.date}T00:00`,
    typedTag: null,
    suggestedTag: null,
    destination: defaultDestination,
  }
}

export function AiImportPage({
  destinations,
  defaultDestination,
  files,
  tags,
  tagSuggesterOf,
  onConfirm,
  onDone,
}: {
  destinations: Destination[]
  defaultDestination: Destination
  files: RecognizedFile[]
  tags: (destination: Destination) => Tag[]
  tagSuggesterOf: (destination: Destination) => TagSuggester
  /** Adds one expense to its destination; a rejected one stays on the list */
  onConfirm: (expense: DraftExpense) => Promise<void>
  /** Called once every expense has been added */
  onDone: () => void
}) {
  const {t, i18n} = useTranslation()
  const defaultCurrency =
    defaultDestination.kind === 'project' ? defaultDestination.project.currency : currencyOf(DEFAULT_PERSONAL_CURRENCY)
  const [drafts, setDrafts] = useState(() =>
    files.flatMap((file, index) =>
      file.status === 'recognized'
        ? file.expenses.map((r, i) => toDraft(r, index, i, defaultDestination, defaultCurrency))
        : [],
    ),
  )
  const projectCurrencies = destinations.flatMap((destination) =>
    destination.kind === 'project' ? [destination.project.currency.code] : [],
  )
  const [confirming, setConfirming] = useState(false)
  const [failedCount, setFailedCount] = useState(0)

  const suggestTagsOf = (asked: DraftExpense[]) => {
    const titled = asked.filter((draft) => draft.title.trim() !== '')
    const askedDestinations = new Map(titled.map((draft) => [destinationKey(draft.destination), draft.destination]))
    for (const [key, destination] of askedDestinations) {
      const ofDestination = titled.filter((draft) => destinationKey(draft.destination) === key)
      for (let start = 0; start < ofDestination.length; start += MAX_SUGGESTED_TITLES) {
        const batch = ofDestination.slice(start, start + MAX_SUGGESTED_TITLES)
        tagSuggesterOf(destination)
          .suggest(batch.map((draft) => draft.title))
          .then(
            (suggestions) =>
              setDrafts((all) =>
                all.map((draft) => {
                  const index = batch.findIndex((asked) => asked.key === draft.key)
                  const stillAsAsked =
                    index >= 0 && draft.title === batch[index].title && destinationKey(draft.destination) === key
                  return stillAsAsked ? {...draft, suggestedTag: suggestions[index]?.tag ?? null} : draft
                }),
              ),
            () => undefined,
          )
      }
    }
  }

  const suggestInitialTags = useEffectEvent(() => suggestTagsOf(drafts))
  useEffect(() => suggestInitialTags(), [])

  const changeDestination = (draft: DraftExpense, destination: Destination) => {
    const moved = {...draft, destination, suggestedTag: null}
    setDrafts((all) => all.map((d) => (d.key === moved.key ? moved : d)))
    suggestTagsOf([moved])
  }

  const allComplete = drafts.every(isComplete)
  const allAccepted = drafts.every((draft) => acceptsCurrency(draft.destination, draft.currency))
  const groups = files
    .map((file, index) => ({file, index, drafts: drafts.filter((draft) => draft.fileIndex === index)}))
    // A file whose expenses were all removed or added has nothing left to review
    .filter(({file, drafts}) => drafts.length > 0 || file.status === 'failed' || file.expenses.length === 0)

  const confirmAll = async () => {
    setConfirming(true)
    setFailedCount(0)
    const failed: DraftExpense[] = []
    // One by one, so the failed ones can stay on the list
    for (const draft of drafts) {
      try {
        await onConfirm(draft)
      } catch {
        failed.push(draft)
      }
    }
    if (failed.length === 0) {
      onDone()
      return
    }
    setDrafts(failed)
    setFailedCount(failed.length)
    setConfirming(false)
  }

  return (
    <>
      {failedCount > 0 && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>{t('aiImport.confirmError', {count: failedCount})}</AlertTitle>
        </Alert>
      )}

      {groups.length === 0 ? (
        <Card className="items-center gap-2 px-6 py-12 text-center">
          <span className="font-medium">{t('aiImport.empty')}</span>
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          {groups.map(({file, index, drafts: fileDrafts}) => (
            <FileGroup key={index} file={file} count={fileDrafts.length}>
              {fileDrafts.map((draft) => (
                <DraftRow
                  key={draft.key}
                  draft={draft}
                  destinations={destinations}
                  currencies={[...new Set([...projectCurrencies, draft.recognizedCurrency.code])].sort()}
                  tags={tags(draft.destination)}
                  tagSuggester={tagSuggesterOf(draft.destination)}
                  locale={i18n.language}
                  disabled={confirming}
                  onChange={(updated) => setDrafts((all) => all.map((d) => (d.key === updated.key ? updated : d)))}
                  onDestinationChange={(destination) => changeDestination(draft, destination)}
                  onRemove={() => setDrafts((all) => all.filter((d) => d.key !== draft.key))}
                />
              ))}
            </FileGroup>
          ))}
        </div>
      )}

      {drafts.length > 0 && (
        <div className="flex flex-wrap items-center justify-end gap-3">
          {!allComplete && <span className="text-[13px] text-muted-foreground">{t('aiImport.incomplete')}</span>}
          {!allAccepted && (
            <span className="text-[13px] text-muted-foreground">{t('aiImport.fixCurrencyMismatches')}</span>
          )}
          <Button
            size="lg"
            className="rounded-lg px-4"
            disabled={!allComplete || !allAccepted || confirming}
            onClick={() => void confirmAll()}
          >
            {confirming ? t('aiImport.confirming') : t('aiImport.confirm', {count: drafts.length})}
          </Button>
        </div>
      )}
    </>
  )
}

/** One uploaded file's expenses under its name; a file without any says why. */
function FileGroup({file, count, children}: {file: RecognizedFile; count: number; children: ReactNode}) {
  const {t} = useTranslation()
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <h2 className="flex items-center gap-2 border-b bg-surface-2 px-4 py-2.5 text-[13px]">
        <FileText className="size-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 truncate font-medium">{file.name}</span>
        {count > 0 && <span className="shrink-0 text-muted-foreground">· {t('project.expenseCount', {count})}</span>}
      </h2>
      {file.status === 'failed' ? (
        <p className="flex items-center gap-2 px-4 py-3 text-destructive">
          <AlertCircle className="size-4 shrink-0" />
          {`${t('aiImport.fileError')} ${t(recognitionErrorKey(file.httpStatus))}`}
        </p>
      ) : count === 0 ? (
        <p className="px-4 py-3 text-muted-foreground">{t('aiImport.fileEmpty')}</p>
      ) : (
        <ul className="divide-y">{children}</ul>
      )}
    </Card>
  )
}

function DraftRow({
  draft,
  destinations,
  currencies,
  tags,
  tagSuggester,
  locale,
  disabled,
  onChange,
  onDestinationChange,
  onRemove,
}: {
  draft: DraftExpense
  destinations: Destination[]
  currencies: string[]
  tags: Tag[]
  tagSuggester: TagSuggester
  locale: string
  disabled: boolean
  onChange: (draft: DraftExpense) => void
  onDestinationChange: (destination: Destination) => void
  onRemove: () => void
}) {
  const {t} = useTranslation()
  const title = draft.title.trim() || t('aiImport.untitled')
  const tag = tagOf(draft)
  const tagColor = draft.typedTag === null ? draft.suggestedTag?.color : tags.find(({name}) => name === tag)?.color
  const missing = <span className="text-destructive">{t('aiImport.missing')}</span>
  const accepted = acceptsCurrency(draft.destination, draft.currency)
  const date =
    draft.dateTimeLocal === '' ? null : new Date(draft.dateTimeLocal).toLocaleDateString(locale, {dateStyle: 'medium'})
  return (
    <li className="flex flex-col gap-2 px-4 py-3">
      <div className="flex items-center gap-3">
        <div className="flex min-w-0 grow flex-col gap-0.5">
          <span className="truncate font-medium">{draft.title.trim() === '' ? missing : draft.title}</span>
          <span className="flex flex-wrap items-center gap-x-1.5 text-[13px] text-muted-foreground">
            <span>{date ?? missing}</span>
            {tag && <TagBadge name={tag} color={tagColor} />}
          </span>
          {draft.destination.kind === 'project' && !accepted && (
            <span className="flex items-center gap-1 text-[13px] text-destructive">
              <TriangleAlert className="size-3.5 shrink-0" />
              {t('aiImport.currencyMismatch', {
                currency: draft.currency.code,
                project: draft.destination.project.name,
                projectCurrency: draft.destination.project.currency.code,
              })}
            </span>
          )}
        </div>
        <span className="shrink-0 font-semibold tabular-nums">
          {draft.amountInMinorUnits === undefined
            ? missing
            : formatAmount(draft.amountInMinorUnits, draft.currency, locale)}
        </span>
        <DraftExpenseDialog
          draft={draft}
          currencies={currencies}
          tags={tags.map(({name}) => name)}
          tagSuggester={tagSuggester}
          onSaved={onChange}
          trigger={
            <Button
              variant="ghost"
              size="icon-sm"
              className="rounded-lg text-muted-foreground"
              aria-label={t('aiImport.edit', {title})}
              disabled={disabled}
            >
              <Pencil />
            </Button>
          }
        />
        <Button
          variant="ghost"
          size="icon-sm"
          className="rounded-lg text-muted-foreground"
          aria-label={t('aiImport.remove', {title})}
          disabled={disabled}
          onClick={onRemove}
        >
          <Trash2 />
        </Button>
      </div>
      <div className="flex justify-end">
        <Select
          value={destinationKey(draft.destination)}
          disabled={disabled}
          onValueChange={(key) =>
            onDestinationChange(
              destinations.find((destination) => destinationKey(destination) === key) ?? draft.destination,
            )
          }
        >
          <SelectTrigger
            aria-label={t('aiImport.destination', {title})}
            aria-invalid={!accepted}
            className="h-8 w-fit max-w-full rounded-md px-2 text-[13px] md:text-[13px]"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end">
            {destinations.map((destination) => (
              <SelectItem
                key={destinationKey(destination)}
                value={destinationKey(destination)}
                disabled={!acceptsCurrency(destination, draft.currency)}
              >
                <span className="truncate">
                  {destination.kind === 'personal' ? t('aiImport.personalDestination') : destination.project.name}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </li>
  )
}
