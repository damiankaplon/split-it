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
          <table className="w-full text-left">
            <thead className="text-[13px] text-muted-foreground">
              <tr>
                <th scope="col" className="px-5 pt-4 pb-2 font-normal">
                  {t('members.member')}
                </th>
                <th scope="col" className="px-5 pt-4 pb-2 text-right font-normal">
                  {t('members.shares')}
                </th>
                <th scope="col" className="px-5 pt-4 pb-2 text-right font-normal">
                  {t('members.covered')}
                </th>
                {viewerIsOwner && (
                  <th scope="col" className="px-5 pt-4 pb-2">
                    <span className="sr-only">{t('members.actions')}</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {totals.data.map(({memberId, sharesTotal, coveredTotal}) => {
                const name = memberName(memberId)
                return (
                  <tr key={memberId} className="border-t">
                    <th scope="row" className="px-5 py-3 font-medium">
                      <span className="flex min-w-0 items-center gap-3">
                        <span
                          className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] font-semibold text-accent-foreground"
                          title={name}
                        >
                          {initials(name)}
                        </span>
                        <span className="truncate">
                          {memberId === currentUserId ? t('balances.you', {name}) : name}
                        </span>
                        {memberId === ownerId && (
                          <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-foreground">
                            {t('members.owner')}
                          </span>
                        )}
                      </span>
                    </th>
                    <td className="px-5 py-3 text-right font-mono tabular-nums">{format(sharesTotal)}</td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums">{format(coveredTotal)}</td>
                    {viewerIsOwner && (
                      <td className="px-5 py-3 text-right">
                        {memberId !== ownerId && (
                          <TransferOwnershipDialog
                            projectId={projectId}
                            newOwnerId={memberId}
                            newOwnerName={name}
                            trigger={
                              <Button variant="outline" size="sm" className="rounded-lg">
                                {t('transferOwnership.trigger')}
                              </Button>
                            }
                          />
                        )}
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </Card>
    </section>
  )
}
