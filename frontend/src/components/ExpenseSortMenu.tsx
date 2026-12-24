import {ChevronDown} from 'lucide-react'
import {useTranslation} from 'react-i18next'
import type {ExpenseSort} from '@/api/expenses'
import {Button} from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

const SORT_LABELS = {
  CREATED_AT: 'project.sortByCreatedAt',
  DATE: 'project.sortByDate',
} as const satisfies Record<ExpenseSort, string>

export function ExpenseSortMenu({value, onChange}: {value: ExpenseSort; onChange: (sort: ExpenseSort) => void}) {
  const {t} = useTranslation()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="rounded-lg text-muted-foreground">
          <ChevronDown />
          <span className="sr-only">{t('project.sort')}: </span>
          {t(SORT_LABELS[value])}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuRadioGroup value={value} onValueChange={(sort) => onChange(sort as ExpenseSort)}>
          {Object.entries(SORT_LABELS).map(([sort, label]) => (
            <DropdownMenuRadioItem key={sort} value={sort}>
              {t(label)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
