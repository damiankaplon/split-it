import {ArrowRight} from 'lucide-react'
import {useTranslation} from 'react-i18next'
import {Link} from 'react-router'
import type {Currency} from '@/api/projects'
import {Button} from '@/components/ui/button'
import {Card} from '@/components/ui/card'
import {useLiveBalance} from '@/lib/useLiveState'
import {formatAmount} from '@/lib/money'
import {cn} from '@/lib/utils'

interface OwnBalanceOverviewProps {
  projectId: string
  currency: Currency
}

export function OwnBalanceOverview({projectId, currency}: OwnBalanceOverviewProps) {
  const {t, i18n} = useTranslation()
  const {balance, connectionFailed} = useLiveBalance(projectId)
  const format = (amount: number) => formatAmount(amount, currency, i18n.language)

  return (
    <section aria-labelledby="balance-heading" className="flex flex-col gap-2">
      <Card className="flex-row items-center justify-between gap-3 px-5 py-4">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 id="balance-heading" className="text-[13px] text-muted-foreground">
            {t('balance.title')}
          </h2>
          {balance === undefined && connectionFailed && <p className="text-destructive">{t('balance.error')}</p>}
          {balance === undefined && !connectionFailed && (
            <p className="text-muted-foreground">{t('balance.loading')}</p>
          )}
          {balance !== undefined && (
            <p
              className={cn(
                'font-mono text-lg font-semibold tabular-nums',
                balance.amount > 0 && 'text-owed',
                balance.amount < 0 && 'text-owe',
                balance.amount === 0 && 'text-muted-foreground',
              )}
            >
              {balance.amount > 0 && t('balance.owed', {amount: format(balance.amount)})}
              {balance.amount < 0 && t('balance.owes', {amount: format(-balance.amount)})}
              {balance.amount === 0 && t('balance.settled')}
            </p>
          )}
        </div>
        <Button asChild variant="outline" size="sm" className="shrink-0 rounded-lg">
          <Link to={{search: '?tab=members'}}>
            {t('balance.details')}
            <ArrowRight />
          </Link>
        </Button>
      </Card>
    </section>
  )
}
