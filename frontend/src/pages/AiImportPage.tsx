import {type ReactNode, useState} from 'react'
import {AlertCircle, FileText, Pencil, Trash2, TriangleAlert} from 'lucide-react'
import {useTranslation} from 'react-i18next'
import type {Currency} from '@/api/projects'
import type {RecognizedExpense} from '@/api/recognition'
import {DraftExpenseDialog} from '@/components/DraftExpenseDialog'
import {TagBadge} from '@/components/TagBadge'
import {Alert, AlertTitle} from '@/components/ui/alert'
import {Button} from '@/components/ui/button'
import {Card} from '@/components/ui/card'
import {type DraftExpense, isComplete, recognitionErrorKey, type RecognizedFile} from '@/lib/aiImport'
import {currencyOf, formatAmount, toMinorUnits} from '@/lib/money'

interface Tag {
  name: string
  color: string | null
}

const toDraft = (
  recognized: RecognizedExpense,
  file: number,
  index: number,
  defaultCurrency: Currency,
): DraftExpense => {
  // The file's currency when it was recognized, the default one otherwise
  const currency: Currency = recognized.currency ?? defaultCurrency
  const amount = recognized.amount === null ? undefined : toMinorUnits(Number(recognized.amount), currency)
  return {
    key: `${file}-${index}`,
    file,
    title: recognized.title ?? '',
    amount: amount !== undefined && amount > 0 ? amount : undefined,
    currency,
    date: recognized.date === null ? '' : `${recognized.date}T00:00`,
    tag: '',
  }
}

export function AiImportPage({
  defaultCurrency = 'PLN',
  allowedCurrencies,
  files,
  tags,
  onConfirm,
  onDone,
}: {
  /** Assumed when a file's currency was not recognized */
  defaultCurrency?: string
  /** A draft in any other currency has to be changed before confirming */
  allowedCurrencies: string[]
  files: RecognizedFile[]
  tags: () => Tag[]
  /** Adds one expense; a rejected one stays on the list */
  onConfirm: (expense: DraftExpense) => Promise<void>
  /** Called once every expense has been added */
  onDone: () => void
}) {
  const {t, i18n} = useTranslation()
  const [drafts, setDrafts] = useState(() =>
    files.flatMap((file, index) =>
      file.status === 'recognized'
        ? file.expenses.map((r, i) => toDraft(r, index, i, currencyOf(defaultCurrency)))
        : [],
    ),
  )
  const [confirming, setConfirming] = useState(false)
  const [failedCount, setFailedCount] = useState(0)

  const allComplete = drafts.every(isComplete)
  const allAllowed = drafts.every((draft) => allowedCurrencies.includes(draft.currency.code))
  const groups = files
    .map((file, index) => ({file, index, drafts: drafts.filter((draft) => draft.file === index)}))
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
                  allowedCurrencies={allowedCurrencies}
                  tags={tags()}
                  locale={i18n.language}
                  disabled={confirming}
                  onChange={(updated) => setDrafts((all) => all.map((d) => (d.key === updated.key ? updated : d)))}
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
          {!allAllowed && (
            <span className="text-[13px] text-muted-foreground">{t('aiImport.disallowedCurrencies')}</span>
          )}
          <Button
            size="lg"
            className="rounded-lg px-4"
            disabled={!allComplete || !allAllowed || confirming}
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
  allowedCurrencies,
  tags,
  locale,
  disabled,
  onChange,
  onRemove,
}: {
  draft: DraftExpense
  allowedCurrencies: string[]
  tags: Tag[]
  locale: string
  disabled: boolean
  onChange: (draft: DraftExpense) => void
  onRemove: () => void
}) {
  const {t} = useTranslation()
  const title = draft.title.trim() || t('aiImport.untitled')
  const missing = <span className="text-destructive">{t('aiImport.missing')}</span>
  const date = draft.date === '' ? null : new Date(draft.date).toLocaleDateString(locale, {dateStyle: 'medium'})
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <div className="flex min-w-0 grow flex-col gap-0.5">
        <span className="truncate font-medium">{draft.title.trim() === '' ? missing : draft.title}</span>
        <span className="flex flex-wrap items-center gap-x-1.5 text-[13px] text-muted-foreground">
          <span>{date ?? missing}</span>
          {draft.tag && <TagBadge name={draft.tag} color={tags.find(({name}) => name === draft.tag)?.color} />}
          {!allowedCurrencies.includes(draft.currency.code) && (
            <span className="flex items-center gap-1 text-destructive">
              <TriangleAlert className="size-3.5" />
              {t('aiImport.otherCurrency', {currency: draft.currency.code})}
            </span>
          )}
        </span>
      </div>
      <span className="shrink-0 font-semibold tabular-nums">
        {draft.amount === undefined ? missing : formatAmount(draft.amount, draft.currency, locale)}
      </span>
      <DraftExpenseDialog
        draft={draft}
        allowedCurrencies={allowedCurrencies}
        tags={tags.map(({name}) => name)}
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
    </li>
  )
}
