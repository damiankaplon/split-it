import {useQuery} from '@tanstack/react-query'
import {useTranslation} from 'react-i18next'
import {type Currency, listMemberTotals} from '@/api/projects'
import {queryKeys} from '@/api/queryKeys'
import {Button} from '@/components/ui/button'
import {Card} from '@/components/ui/card'
import {TransferOwnershipDialog} from '@/components/TransferOwnershipDialog'
import {initials} from '@/lib/initials'
import {formatAmount} from '@/lib/money'

interface MembersSectionProps {
  projectId: string
  currency: Currency
  ownerId: string
  currentUserId: string
  memberName: (userId: string) => string
}

export function MembersSection({projectId, currency, ownerId, currentUserId, memberName}: MembersSectionProps) {
  const {t, i18n} = useTranslation()
  const totals = useQuery({
    queryKey: queryKeys.project.memberTotals(projectId),
    queryFn: () => listMemberTotals(projectId),
  })
  const format = (amount: number) => formatAmount(amount, currency, i18n.language)
  const viewerIsOwner = ownerId === currentUserId
  const columns = viewerIsOwner
    ? 'sm:grid-cols-[minmax(0,1fr)_auto_auto_auto]'
    : 'sm:grid-cols-[minmax(0,1fr)_auto_auto]'
  const rowSpan = viewerIsOwner ? 'sm:col-span-4' : 'sm:col-span-3'

  return (
    <section aria-labelledby="members-heading" className="flex flex-col gap-2">
      <h2 id="members-heading" className="text-base font-semibold">
        {t('members.title')}
      </h2>
      <Card className="gap-0 py-0">
        {totals.isPending && <p className="px-5 py-4 text-muted-foreground">{t('members.loading')}</p>}
        {totals.isError && (
          <p className="flex flex-wrap items-center gap-2 px-5 py-4 text-destructive">
            {t('members.error')}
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
          <ul className={`grid grid-cols-2 gap-x-4 ${columns}`}>
            <li
              aria-hidden="true"
              className={`hidden grid-cols-subgrid px-5 pt-4 pb-2 text-[13px] text-muted-foreground sm:grid ${rowSpan}`}
            >
              <span>{t('members.member')}</span>
              <span className="text-right">{t('members.shares')}</span>
              <span className="text-right">{t('members.covered')}</span>
              {viewerIsOwner && <span />}
            </li>
            {totals.data.map(({memberId, sharesTotal, coveredTotal}) => {
              const name = memberName(memberId)
              return (
                <li
                  key={memberId}
                  className={`col-span-2 grid grid-cols-subgrid items-center gap-y-3 border-t px-4 py-3 sm:px-5 ${rowSpan}`}
                >
                  <span className="col-span-2 flex min-w-0 items-center gap-3 font-medium sm:col-span-1">
                    <span
                      className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] font-semibold text-accent-foreground"
                      title={name}
                    >
                      {initials(name)}
                    </span>
                    <span className="truncate">{memberId === currentUserId ? t('members.you', {name}) : name}</span>
                    {memberId === ownerId && (
                      <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-foreground">
                        {t('members.owner')}
                      </span>
                    )}
                  </span>
                  <Amount label={t('members.shares')} value={format(sharesTotal)} className="text-left sm:text-right" />
                  <Amount label={t('members.covered')} value={format(coveredTotal)} className="text-right" />
                  {viewerIsOwner && memberId !== ownerId && (
                    <span className="col-span-2 sm:col-span-1">
                      <TransferOwnershipDialog
                        projectId={projectId}
                        newOwnerId={memberId}
                        newOwnerName={name}
                        trigger={
                          <Button variant="outline" size="sm" className="w-full rounded-lg sm:w-auto">
                            {t('transferOwnership.trigger')}
                          </Button>
                        }
                      />
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </Card>
    </section>
  )
}

function Amount({label, value, className}: {label: string; value: string; className: string}) {
  return (
    <span className={`flex flex-col ${className}`}>
      <span className="text-xs text-muted-foreground sm:sr-only">{label}</span>
      <span className="font-mono tabular-nums">{value}</span>
    </span>
  )
}
