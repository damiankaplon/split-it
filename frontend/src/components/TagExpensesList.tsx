import {type ReactNode} from 'react'
import {useInfiniteQuery} from '@tanstack/react-query'
import {AlertCircle} from 'lucide-react'
import {useTranslation} from 'react-i18next'
import type {QueryKeyPrefix} from '@/api/queryKeys'
import {Alert, AlertTitle} from '@/components/ui/alert'
import {Card} from '@/components/ui/card'
import {InfiniteScrollTrigger} from '@/components/InfiniteScrollTrigger'
import {MonthGroupedList} from '@/components/MonthGroupedList'
import {dateRangeQuery} from '@/lib/dateRange'

const PAGE_SIZE = 20

interface Page<T> {
  items: T[]
  page: number
  hasNext: boolean
}

interface TagExpensesListProps<T> {
  /** Extended with the tag and the range. */
  queryKeyPrefix: QueryKeyPrefix
  tag: string
  /** Both dates are ISO (YYYY-MM-DD) and inclusive. */
  from: string
  to: string
  load: (query: {page: number; size: number; tag: string; from?: string; to?: string}) => Promise<Page<T>>
  renderItem: (item: T) => ReactNode
}

/** The expenses of one tag within a date range, newest first, loaded page by page. */
export function TagExpensesList<T extends {id: string; date: string}>({
  queryKeyPrefix,
  tag,
  from,
  to,
  load,
  renderItem,
}: TagExpensesListProps<T>) {
  const {t, i18n} = useTranslation()
  const expenses = useInfiniteQuery({
    queryKey: [...queryKeyPrefix, tag, from, to],
    queryFn: ({pageParam}) => load({page: pageParam, size: PAGE_SIZE, tag, ...dateRangeQuery({from, to})}),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.hasNext ? last.page + 1 : undefined),
  })
  const items = expenses.data?.pages.flatMap((page) => page.items) ?? []

  return (
    <section className="flex flex-col gap-3" aria-label={t('charts.expensesOf', {tag})}>
      <h2 className="font-semibold">{t('charts.expensesOf', {tag})}</h2>

      {expenses.isPending && <p className="text-muted-foreground">{t('project.loadingExpenses')}</p>}

      {expenses.isError && (
        <Alert variant="destructive" className="max-w-xl">
          <AlertCircle />
          <AlertTitle>{t('project.expensesError')}</AlertTitle>
        </Alert>
      )}

      {expenses.isSuccess && items.length === 0 && (
        <Card className="items-center px-6 py-12 text-center">
          <span className="font-medium">{t('project.noMatches')}</span>
        </Card>
      )}

      {expenses.isSuccess && items.length > 0 && (
        <div className="flex flex-col gap-5">
          <Card className="gap-0 py-0">
            <MonthGroupedList items={items} locale={i18n.language} renderItem={renderItem} />
          </Card>
          {expenses.hasNextPage && (
            <InfiniteScrollTrigger
              loading={expenses.isFetchingNextPage}
              onLoadMore={() => void expenses.fetchNextPage()}
            />
          )}
        </div>
      )}
    </section>
  )
}
