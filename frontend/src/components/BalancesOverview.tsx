import {useQuery} from '@tanstack/react-query'
import {ArrowRight} from 'lucide-react'
import {useTranslation} from 'react-i18next'
import {Link} from 'react-router'
import {type Currency, listMemberTotals} from '@/api/projects'
import {queryKeys} from '@/api/queryKeys'
import {Button} from '@/components/ui/button'
import {Card} from '@/components/ui/card'
import {initials} from '@/lib/initials'
import {formatAmount} from '@/lib/money'
import {cn} from '@/lib/utils'

interface BalancesOverviewProps {
  projectId: string
  currency: Currency
  currentUserId: string
  memberName: (userId: string) => string
}

export function BalancesOverview({projectId, currency, currentUserId, memberName}: BalancesOverviewProps) {
  const {t, i18n} = useTranslation()
  const totals = useQuery({
    queryKey: queryKeys.project.memberTotals(projectId),
    queryFn: () => listMemberTotals(projectId),
  })
  const format = (amount: number) => formatAmount(amount, currency, i18n.language)

  return (
    <section aria-labelledby="balances-heading" className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <h2 id="balances-heading" className="text-base font-semibold">
          {t('balances.title')}
        </h2>
        <Button asChild variant="outline" size="sm" className="rounded-lg">
          <Link to={{search: '?tab=members'}}>
            {t('balances.details')}
            <ArrowRight />
          </Link>
        </Button>
      </div>
      <Card className="gap-0 py-0">
        {totals.isPending && <p className="px-5 py-4 text-muted-foreground">{t('balances.loading')}</p>}
        {totals.isError && (
          <p className="flex flex-wrap items-center gap-2 px-5 py-4 text-destructive">
            {t('balances.error')}
            <Button
              variant="link"
              className="h-auto p-0 text-destructive underline"
              onClick={() => void totals.refetch()}
            >
              {t('project.retry')}
            </Button>
          </p>
        )}
        {totals.isSuccess && (
          <ul className="flex flex-col p-2">
            {totals.data.map(({memberId, balance}) => {
              const name = memberName(memberId)
              return (
                <li key={memberId} className="flex items-center gap-3 rounded-xl px-3 py-2.5">
                  <span
                    className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] font-semibold text-accent-foreground"
                    title={name}
                  >
                    {initials(name)}
                  </span>
                  <span className="min-w-0 grow truncate font-medium">
                    {memberId === currentUserId ? t('balances.you', {name}) : name}
                  </span>
                  <span
                    className={cn(
                      'shrink-0 font-mono text-[15px] font-medium tabular-nums',
                      balance > 0 && 'text-owed',
                      balance < 0 && 'text-owe',
                      balance === 0 && 'text-muted-foreground',
                    )}
                  >
                    {balance > 0 && t('balances.owed', {amount: format(balance)})}
                    {balance < 0 && t('balances.owes', {amount: format(-balance)})}
                    {balance === 0 && t('balances.settled')}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </Card>
    </section>
  )
}
