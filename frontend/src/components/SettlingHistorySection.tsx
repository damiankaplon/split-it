import {useState} from 'react'
import {useQuery} from '@tanstack/react-query'
import {ArrowDownLeft, ArrowUpRight, ChevronDown} from 'lucide-react'
import {useTranslation} from 'react-i18next'
import {listConfirmedSettlements} from '@/api/debts'
import type {Currency} from '@/api/projects'
import {queryKeys} from '@/api/queryKeys'
import {Button} from '@/components/ui/button'
import {Card} from '@/components/ui/card'
import {formatInstant} from '@/lib/instants'
import {formatAmount} from '@/lib/money'
import {cn} from '@/lib/utils'

interface SettlingHistorySectionProps {
  projectId: string
  currency: Currency
  currentUserId: string
  memberName: (userId: string) => string
}

export function SettlingHistorySection({projectId, currency, currentUserId, memberName}: SettlingHistorySectionProps) {
  const {t, i18n} = useTranslation()
  const [shown, setShown] = useState(false)
  const history = useQuery({
    queryKey: queryKeys.project.settlingHistory(projectId),
    queryFn: () => listConfirmedSettlements(projectId),
    enabled: shown,
  })

  return (
    <section aria-labelledby="settling-history-heading" className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <h2 id="settling-history-heading" className="text-base font-semibold">
          {t('settlingHistory.title')}
        </h2>
        <Button
          variant="outline"
          size="sm"
          className="rounded-lg"
          aria-expanded={shown}
          aria-controls="settling-history"
          onClick={() => setShown((open) => !open)}
        >
          {shown ? t('settlingHistory.hide') : t('settlingHistory.show')}
          <ChevronDown className={cn('transition-transform', shown && 'rotate-180')} />
        </Button>
      </div>
      {shown && (
        <Card id="settling-history" className="gap-0 py-0">
          {history.isPending && <p className="px-5 py-4 text-muted-foreground">{t('settlingHistory.loading')}</p>}
          {history.isError && (
            <p className="flex flex-wrap items-center gap-2 px-5 py-4 text-destructive">
              {t('settlingHistory.error')}
              <Button
                variant="link"
                className="h-auto p-0 text-destructive underline"
                onClick={() => void history.refetch()}
              >
                {t('project.retry')}
              </Button>
            </p>
          )}
          {history.isSuccess && history.data.length === 0 && (
            <p className="px-5 py-4 text-muted-foreground">{t('settlingHistory.empty')}</p>
          )}
          {history.isSuccess && history.data.length > 0 && (
            <ul className="flex flex-col p-2">
              {history.data.map((settlement) => {
                const paidByMe = settlement.debtorId === currentUserId
                const counterpart = memberName(paidByMe ? settlement.creditorId : settlement.debtorId)
                const Icon = paidByMe ? ArrowUpRight : ArrowDownLeft
                return (
                  <li key={settlement.id} className="flex items-center gap-3 rounded-xl px-3 py-2.5">
                    <span
                      className={cn(
                        'inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-2',
                        paidByMe ? 'text-owe' : 'text-owed',
                      )}
                    >
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <span className="flex min-w-0 grow flex-col gap-0.5">
                      <span className="truncate font-medium">
                        {paidByMe
                          ? t('settlingHistory.paid', {name: counterpart})
                          : t('settlingHistory.received', {name: counterpart})}
                      </span>
                      <span className="text-[13px] text-muted-foreground">
                        {formatInstant(settlement.confirmedAt, i18n.language, {dateStyle: 'medium'})}
                      </span>
                    </span>
                    <span
                      className={cn(
                        'shrink-0 font-mono text-[15px] font-medium tabular-nums',
                        paidByMe ? 'text-owe' : 'text-owed',
                      )}
                    >
                      {formatAmount(settlement.amount, currency, i18n.language)}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      )}
    </section>
  )
}
