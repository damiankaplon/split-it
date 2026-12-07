import {type FormEvent, type ReactNode, useState} from 'react'
import {TriangleAlert} from 'lucide-react'
import {NumericFormat} from 'react-number-format'
import {useTranslation} from 'react-i18next'
import {Alert, AlertTitle} from '@/components/ui/alert'
import {Button} from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {Input} from '@/components/ui/input'
import {Label} from '@/components/ui/label'
import type {DraftExpense} from '@/lib/aiImport'
import {currencyOf, decimalSeparator, fitsInMinorUnits, formatAmount, toMinorUnits, zeroAmount} from '@/lib/money'

interface DraftExpenseDialogProps {
  draft: DraftExpense
  /** The currencies the expense can be saved in */
  allowedCurrencies: string[]
  tags: string[]
  trigger: ReactNode
  onSaved: (draft: DraftExpense) => void
}

export function DraftExpenseDialog({draft, allowedCurrencies, tags, trigger, onSaved}: DraftExpenseDialogProps) {
  const {t, i18n} = useTranslation()
  const currencyNames = new Intl.DisplayNames(i18n.language, {type: 'currency'})
  const hasAllowedCurrency = allowedCurrencies.includes(draft.currency.code)
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState<number | undefined>()
  const [currencyCode, setCurrencyCode] = useState(draft.currency.code)
  const [date, setDate] = useState('')
  const [tag, setTag] = useState('')

  const currency = currencyOf(currencyCode)
  const amountInMinorUnits = amount === undefined ? 0 : toMinorUnits(amount, currency)
  // The amount may have been typed in a currency with a higher limit than the one picked afterwards
  const canSubmit =
    title.trim() !== '' &&
    amount !== undefined &&
    amountInMinorUnits > 0 &&
    fitsInMinorUnits(amount, currency) &&
    allowedCurrencies.includes(currencyCode) &&
    date !== ''

  const onOpenChange = (next: boolean) => {
    setOpen(next)
    if (next) {
      setTitle(draft.title)
      setAmount(draft.amount === undefined ? undefined : draft.amount / 10 ** draft.currency.minorUnits)
      // Kept even when not allowed, so that changing it is the user's decision
      setCurrencyCode(draft.currency.code)
      setDate(draft.date)
      setTag(draft.tag)
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    onSaved({...draft, title: title.trim(), amount: amountInMinorUnits, currency, date, tag: tag.trim()})
    setOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="gap-5 sm:max-w-[480px]">
        <form onSubmit={onSubmit} className="contents">
          <DialogHeader className="gap-1.5">
            <DialogTitle>{t('aiImport.editTitle')}</DialogTitle>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            {!hasAllowedCurrency && (
              <Alert variant="destructive">
                <TriangleAlert />
                <AlertTitle className="line-clamp-none">
                  {t('aiImport.importedInOtherCurrency', {
                    amount:
                      draft.amount === undefined
                        ? draft.currency.code
                        : formatAmount(draft.amount, draft.currency, i18n.language),
                  })}
                </AlertTitle>
              </Alert>
            )}

            <div className="flex flex-col gap-2">
              <Label htmlFor="draft-title">{t('expenseDialog.titleLabel')}</Label>
              <Input
                id="draft-title"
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
                <Label htmlFor="draft-amount">{t('expenseDialog.amountLabel', {currency: currency.code})}</Label>
                <NumericFormat
                  customInput={Input}
                  id="draft-amount"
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
                <Label htmlFor="draft-currency">{t('personalExpenseDialog.currencyLabel')}</Label>
                <select
                  id="draft-currency"
                  className="h-11 w-full rounded-lg border border-input bg-transparent px-3 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/20 md:text-sm dark:bg-input/30"
                  value={currencyCode}
                  onChange={(e) => setCurrencyCode(e.target.value)}
                >
                  {/* Shows what was imported; it can't be picked */}
                  {!hasAllowedCurrency && (
                    <option value={draft.currency.code} disabled>
                      {currencyNames.of(draft.currency.code)} ({draft.currency.code})
                    </option>
                  )}
                  {allowedCurrencies.map((code) => (
                    <option key={code} value={code}>
                      {currencyNames.of(code)} ({code})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="draft-date">{t('expenseDialog.dateLabel')}</Label>
                <Input
                  id="draft-date"
                  type="datetime-local"
                  className="h-11 rounded-lg"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="draft-tag">
                {t('expenseDialog.tagLabel')}
                <span className="font-normal text-muted-foreground">{t('expenseDialog.optional')}</span>
              </Label>
              <Input
                id="draft-tag"
                list="draft-tag-options"
                placeholder={t('expenseDialog.tagPlaceholder')}
                className="h-11 rounded-lg"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                autoComplete="off"
              />
              <datalist id="draft-tag-options">
                {tags.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </div>
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" size="lg" className="rounded-lg px-4">
                {t('aiImport.cancel')}
              </Button>
            </DialogClose>
            <Button type="submit" size="lg" className="rounded-lg px-4" disabled={!canSubmit}>
              {t('aiImport.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
