import {type FormEvent, type ReactNode, useState} from 'react'
import {useMutation, useQueryClient} from '@tanstack/react-query'
import {NumericFormat} from 'react-number-format'
import {useTranslation} from 'react-i18next'
import {createExpense, type Expense, type ExpenseRequest, type Tag, updateExpense} from '@/api/expenses'
import {invalidateProjectExpenses} from '@/api/invalidate'
import type {Currency} from '@/api/projects'
import {Button} from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {Input} from '@/components/ui/input'
import {Label} from '@/components/ui/label'
import {inputValueToInstant, instantToInputValue, nowInputValue} from '@/lib/instants'
import {decimalSeparator, fitsInMinorUnits, toMinorUnits, zeroAmount} from '@/lib/money'
import {projectTagSuggester, useSuggestedTag} from '@/lib/tagSuggestion'
import {cn} from '@/lib/utils'

interface ExpenseDialogProps {
  projectId: string
  currency: Currency
  /** Existing project tags, offered as suggestions; any new name creates a tag. */
  tags: Tag[]
  /** The expense to edit; without it the dialog creates a new one. */
  expense?: Expense
  /** Element that opens the dialog. */
  trigger: ReactNode
}

export function ExpenseDialog({projectId, currency, tags, expense, trigger}: ExpenseDialogProps) {
  const {t, i18n} = useTranslation()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState<number | undefined>()
  const [date, setDate] = useState('')
  const [typedTag, setTypedTag] = useState<string | null>(null)
  const save = useMutation({
    mutationFn: (request: ExpenseRequest) =>
      expense ? updateExpense(projectId, expense.id, request) : createExpense(projectId, request),
    onSuccess: () => {
      void invalidateProjectExpenses(queryClient, projectId)
      setOpen(false)
    },
  })

  const editing = expense !== undefined
  const submitting = save.isPending
  const error = save.isError ? (editing ? t('expenseDialog.editError') : t('expenseDialog.addError')) : null
  const suggestedTag = useSuggestedTag(title, editing ? null : projectTagSuggester(projectId))
  const tag = typedTag ?? suggestedTag?.name ?? ''
  const tagIsSuggested = typedTag === null && suggestedTag !== null
  const amountInMinorUnits = amount === undefined ? 0 : toMinorUnits(amount, currency)
  const canSubmit = !submitting && title.trim() !== '' && amountInMinorUnits > 0 && date !== ''

  const onOpenChange = (next: boolean) => {
    setOpen(next)
    if (next) {
      setTitle(expense?.title ?? '')
      setAmount(expense && expense.amount / 10 ** currency.minorUnits)
      setDate(expense ? instantToInputValue(expense.date) : nowInputValue())
      setTypedTag(expense?.tag ?? null)
      save.reset()
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    save.mutate({
      title: title.trim(),
      amount: amountInMinorUnits,
      date: inputValueToInstant(date),
      tag: tag.trim() || undefined,
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="gap-5 sm:max-w-[480px]">
        <form onSubmit={onSubmit} className="contents">
          <DialogHeader className="gap-1.5">
            <DialogTitle>{editing ? t('expenseDialog.editTitle') : t('expenseDialog.addTitle')}</DialogTitle>
            <DialogDescription>{t('expenseDialog.description')}</DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="expense-title">{t('expenseDialog.titleLabel')}</Label>
              <Input
                id="expense-title"
                placeholder={t('expenseDialog.titlePlaceholder')}
                className="h-11 rounded-lg"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                autoFocus
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="expense-amount">{t('expenseDialog.amountLabel', {currency: currency.code})}</Label>
                {/* Only positive amounts with at most the currency's decimal places can be typed */}
                <NumericFormat
                  customInput={Input}
                  id="expense-amount"
                  placeholder={zeroAmount(currency, i18n.language)}
                  className="h-11 rounded-lg tabular-nums"
                  decimalSeparator={decimalSeparator(i18n.language)}
                  allowedDecimalSeparators={[',', '.']}
                  decimalScale={currency.minorUnits}
                  allowNegative={false}
                  isAllowed={({floatValue}) => floatValue === undefined || fitsInMinorUnits(floatValue, currency)}
                  value={amount ?? ''}
                  onValueChange={({floatValue}) => setAmount(floatValue)}
                  required
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="expense-date">{t('expenseDialog.dateLabel')}</Label>
                <Input
                  id="expense-date"
                  type="datetime-local"
                  className="h-11 rounded-lg"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="expense-tag">
                {t('expenseDialog.tagLabel')}
                <span className="font-normal text-muted-foreground">{t('expenseDialog.optional')}</span>
              </Label>
              <Input
                id="expense-tag"
                list="expense-tag-options"
                placeholder={t('expenseDialog.tagPlaceholder')}
                className="h-11 rounded-lg"
                value={tag}
                onChange={(e) => setTypedTag(e.target.value)}
                autoComplete="off"
              />
              <datalist id="expense-tag-options">
                {tags.map(({name}) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
              {!editing && (
                <p className={cn('text-[13px] text-muted-foreground', !tagIsSuggested && 'invisible')}>
                  {t('expenseDialog.tagSuggested')}
                </p>
              )}
            </div>

            {error && (
              <p className="text-[13px] text-destructive" role="alert">
                {error}
              </p>
            )}
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" size="lg" className="rounded-lg px-4">
                {t('expenseDialog.cancel')}
              </Button>
            </DialogClose>
            <Button type="submit" size="lg" className="rounded-lg px-4" disabled={!canSubmit}>
              {editing ? t('expenseDialog.save') : t('expenseDialog.add')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
