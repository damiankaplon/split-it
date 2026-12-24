import {useTranslation} from 'react-i18next'
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from '@/components/ui/select'

export function CurrencySelect({
  id,
  value,
  currencies,
  onChange,
}: {
  id: string
  value: string
  currencies: string[]
  onChange: (code: string) => void
}) {
  const {i18n} = useTranslation()
  const currencyNames = new Intl.DisplayNames(i18n.language, {type: 'currency'})
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {currencies.map((code) => (
          <SelectItem key={code} value={code}>
            <span className="truncate">
              {currencyNames.of(code)} ({code})
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
