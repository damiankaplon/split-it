import {TagBadge} from '@/components/TagBadge'
import {type ReactNode, useState} from 'react'
import {keepPreviousData, useInfiniteQuery, useQuery, useQueryClient} from '@tanstack/react-query'
import {AlertCircle, ChevronUp, FolderOpen, Pencil, Plus, Search, SlidersHorizontal, Trash2} from 'lucide-react'
import {useTranslation} from 'react-i18next'
import {Link, useSearchParams} from 'react-router'
import {
  getPersonalExpensesTotal,
  getPersonalTotalsByTag,
  listPersonalExpenses,
  listPersonalTags,
  mergePersonalTags,
  type PersonalExpense,
} from '@/api/personal'
import {invalidatePersonalExpenses} from '@/api/invalidate'
import {listProjects} from '@/api/projects'
import {type PersonalExpenseFilters, queryKeys} from '@/api/queryKeys'
import {DateRangeFilter} from '@/components/DateRangeFilter'
import {DeletePersonalExpenseDialog} from '@/components/DeletePersonalExpenseDialog'
import {InfiniteScrollTrigger} from '@/components/InfiniteScrollTrigger'
import {MonthGroupedList} from '@/components/MonthGroupedList'
import {PersonalExpenseDialog} from '@/components/PersonalExpenseDialog'
import {TagExpensesList} from '@/components/TagExpensesList'
import {TagTotalsCharts} from '@/components/TagTotalsChart'
import {Alert, AlertDescription, AlertTitle} from '@/components/ui/alert'
import {Button} from '@/components/ui/button'
import {Card} from '@/components/ui/card'
import {Input} from '@/components/ui/input'
import {type DateRange, dateRangeQuery, isDateRangeSet} from '@/lib/dateRange'
import {Tabs, TabsContent, TabsList, TabsTrigger} from '@/components/ui/tabs'
import {formatInstant} from '@/lib/instants'
import {formatAmount} from '@/lib/money'
import {useDebouncedValue} from '@/lib/useDebouncedValue'

const PAGE_SIZE = 20
const SEARCH_DEBOUNCE_MS = 300
const DEFAULT_CURRENCY = 'PLN'

const expenseFilterQuery = (filters: PersonalExpenseFilters) => ({
  title: filters.title,
  tag: filters.tag ?? undefined,
  ...dateRangeQuery(filters.dates),
})

const NO_PROJECTS: ReadonlyMap<string, string> = new Map()

/** The signed-in user's own expenses, unrelated to any project. */
export function PersonalExpensesPage() {
  const {t, i18n} = useTranslation()
  const queryClient = useQueryClient()
  const [searchInput, setSearchInput] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(() => {
    const params = new URLSearchParams(window.location.search)
    return params.has('from') || params.has('to')
  })
  const title = useDebouncedValue(searchInput, SEARCH_DEBOUNCE_MS).trim()
  const [tag, setTag] = useState<string | null>(null)
  const [searchParams, setSearchParams] = useSearchParams()
  // The Savings page links here with the period's days as `from` and `to`
  const [dates, setDates] = useState<DateRange>(() => ({
    from: searchParams.get('from') ?? '',
    to: searchParams.get('to') ?? '',
  }))
  const filters: PersonalExpenseFilters = {title, tag, dates}
  const filtered = title !== '' || tag !== null || isDateRangeSet(dates)
  // New expenses default to the currency used last
  const [lastCurrency, setLastCurrency] = useState<string | null>(null)
  const tab = searchParams.get('tab') === 'charts' ? 'charts' : 'feed'

  // Only the projects the user still belongs to; an expense from any other gets no link
  const projects = useQuery({
    queryKey: queryKeys.projectList,
    queryFn: listProjects,
    select: (list): ReadonlyMap<string, string> => new Map(list.map((p) => [p.id, p.name])),
  })
  const projectNames = projects.data ?? NO_PROJECTS

  const tags = useQuery({queryKey: queryKeys.personal.tags, queryFn: listPersonalTags}).data ?? []

  const sums = useQuery({
    queryKey: queryKeys.personal.total(filters),
    queryFn: () => getPersonalExpensesTotal(expenseFilterQuery(filters)),
    placeholderData: keepPreviousData,
  })

  const expenses = useInfiniteQuery({
    queryKey: queryKeys.personal.expenses(filters),
    queryFn: ({pageParam}) => listPersonalExpenses({page: pageParam, size: PAGE_SIZE, ...expenseFilterQuery(filters)}),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.hasNext ? last.page + 1 : undefined),
    // The previous filters' results stay until the new ones arrive
    placeholderData: keepPreviousData,
  })
  const items = expenses.data?.pages.flatMap((page) => page.items) ?? []
  const expenseCount = expenses.isSuccess ? expenses.data.pages.at(-1)?.totalElements : undefined

  const firstLoadedCurrency = expenses.data?.pages[0]?.items[0]?.currency.code
  if (lastCurrency === null && firstLoadedCurrency !== undefined) setLastCurrency(firstLoadedCurrency)

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-6 pt-7 pb-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[28px] leading-[34px] font-semibold tracking-[-0.025em]">{t('personal.title')}</h1>
          <p className="text-muted-foreground">
            {t('personal.subtitle')}
            {expenseCount !== undefined && !filtered && ` · ${t('project.expenseCount', {count: expenseCount})}`}
            {sums.isSuccess &&
              sums.data.length > 0 &&
              ` · ${t('project.totalExpenses', {amount: sums.data.map((s) => formatAmount(s.total, s.currency, i18n.language)).join(' + ')})}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <PersonalExpenseDialog
            defaultCurrency={lastCurrency ?? DEFAULT_CURRENCY}
            tags={tags}
            onCreated={(expense) => setLastCurrency(expense.currency.code)}
            trigger={
              <Button className="rounded-lg">
                <Plus />
                {t('personalExpenseDialog.add')}
              </Button>
            }
          />
        </div>
      </div>

      <Tabs
        value={tab}
        onValueChange={(value) => setSearchParams(value === 'charts' ? {tab: value} : {}, {replace: true})}
      >
        <TabsList>
          <TabsTrigger value="feed">{t('tabs.feed')}</TabsTrigger>
          <TabsTrigger value="charts">{t('tabs.charts')}</TabsTrigger>
        </TabsList>

        <TabsContent value="charts">
          <TagTotalsCharts
            queryKeyPrefix={queryKeys.personal.tagTotals}
            load={getPersonalTotalsByTag}
            onMergeTags={async (from, into) => {
              await mergePersonalTags(from, into)
              if (tag === from) setTag(null)
              void invalidatePersonalExpenses(queryClient)
            }}
            initialRange={dates}
            renderTagExpenses={({tag: selected, from, to}) => (
              <TagExpensesList
                queryKeyPrefix={queryKeys.personal.tagExpenses}
                tag={selected}
                from={from}
                to={to}
                load={listPersonalExpenses}
                renderItem={(expense) => (
                  <PersonalExpenseRow
                    key={expense.id}
                    expense={expense}
                    projectNames={projectNames}
                    locale={i18n.language}
                    actions={null}
                  />
                )}
              />
            )}
          />
        </TabsContent>

        <TabsContent value="feed">
          <div className="flex flex-col gap-3">
            <div className="flex max-w-sm items-center gap-2">
              <div className="relative grow">
                <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  aria-label={t('project.search')}
                  placeholder={t('project.search')}
                  className="rounded-full pl-10"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                />
              </div>
              <Button
                variant="outline"
                size="icon"
                className="size-11 shrink-0 rounded-full"
                aria-expanded={filtersOpen}
                aria-label={filtersOpen ? t('project.hideFilters') : t('project.showFilters')}
                title={filtersOpen ? t('project.hideFilters') : t('project.showFilters')}
                onClick={() => setFiltersOpen((open) => !open)}
              >
                {filtersOpen ? <ChevronUp /> : <SlidersHorizontal />}
              </Button>
            </div>
            {filtersOpen && (
              <>
                {tags.length > 0 && (
                  <select
                    aria-label={t('project.filterByTag')}
                    className="h-11 max-w-sm rounded-lg border border-input bg-card px-3 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/20 md:text-sm"
                    value={tag ?? ''}
                    onChange={(e) => setTag(e.target.value === '' ? null : e.target.value)}
                  >
                    <option value="">{t('project.allTags')}</option>
                    {tags.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                )}
                <DateRangeFilter value={dates} onChange={setDates} />
              </>
            )}
          </div>

          {expenses.isPending && <p className="text-muted-foreground">{t('project.loadingExpenses')}</p>}

          {expenses.isError && (
            <Alert variant="destructive" className="max-w-xl">
              <AlertCircle />
              <AlertTitle>{t('project.expensesError')}</AlertTitle>
              <AlertDescription>
                <Button
                  variant="link"
                  className="h-auto p-0 text-destructive underline"
                  onClick={() => void expenses.refetch()}
                >
                  {t('project.retry')}
                </Button>
              </AlertDescription>
            </Alert>
          )}

          {expenses.isSuccess && items.length === 0 && (
            <Card className="items-center gap-2 px-6 py-12 text-center">
              <span className="font-medium">{filtered ? t('project.noMatches') : t('project.noExpenses')}</span>
              {!filtered && <span className="text-muted-foreground">{t('personal.noExpensesHint')}</span>}
            </Card>
          )}

          {expenses.isSuccess && items.length > 0 && (
            <div className="flex flex-col gap-5">
              <Card className="gap-0 py-0">
                <MonthGroupedList
                  items={items}
                  locale={i18n.language}
                  renderItem={(expense) => (
                    <PersonalExpenseRow
                      key={expense.id}
                      expense={expense}
                      projectNames={projectNames}
                      locale={i18n.language}
                      actions={
                        <>
                          <PersonalExpenseDialog
                            defaultCurrency={expense.currency.code}
                            tags={tags}
                            expense={expense}
                            trigger={
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                className="rounded-lg text-muted-foreground"
                                aria-label={t('personalExpenseDialog.edit', {title: expense.title})}
                              >
                                <Pencil />
                              </Button>
                            }
                          />
                          <DeletePersonalExpenseDialog
                            expense={expense}
                            trigger={
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                className="rounded-lg text-muted-foreground hover:text-destructive"
                                aria-label={t('personalDeleteDialog.trigger', {title: expense.title})}
                              >
                                <Trash2 />
                              </Button>
                            }
                          />
                        </>
                      }
                    />
                  )}
                />
              </Card>
              {expenses.hasNextPage && (
                <InfiniteScrollTrigger
                  loading={expenses.isFetchingNextPage}
                  onLoadMore={() => void expenses.fetchNextPage()}
                />
              )}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </main>
  )
}

function PersonalExpenseRow({
  expense,
  projectNames,
  locale,
  actions,
}: {
  expense: PersonalExpense
  projectNames: ReadonlyMap<string, string>
  locale: string
  actions: ReactNode
}) {
  // The backend sends an exact instant, shown in the user's zone
  const date = formatInstant(expense.date, locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
  const projectName = expense.project && projectNames.get(expense.project.projectId)
  return (
    <li className="group rounded-xl px-3 py-2.5 transition-colors hover:bg-surface-2">
      <div className="flex items-center gap-3">
        <div className="flex min-w-0 grow flex-col gap-0.5">
          <span className="truncate text-[15px] font-medium">{expense.title}</span>
          <span className="text-[13px] text-muted-foreground">{date}</span>
        </div>
        <span className="shrink-0 font-mono text-[15px] font-medium tracking-[-0.01em] tabular-nums">
          {formatAmount(expense.amount, expense.currency, locale)}
        </span>
        {/* Row actions show on hover and focus, and always on touch screens */}
        <div className="flex shrink-0 items-center opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
          {actions}
        </div>
      </div>
      {/* Rows of their own below the amount, so a long project name or tag gets the card's full width */}
      {expense.project && projectName && (
        <div className="flex pt-1.5">
          <Link
            to={`/projects/${expense.project.projectId}?expense=${expense.project.projectExpenseId}`}
            title={projectName}
            className="inline-flex max-w-full items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground transition-colors hover:bg-accent/70 hover:underline"
          >
            <FolderOpen className="size-3 shrink-0" aria-hidden />
            <span className="truncate">{projectName}</span>
          </Link>
        </div>
      )}
      {expense.tag && (
        <div className="flex pt-1.5">
          <TagBadge name={expense.tag} color={expense.tagColor} />
        </div>
      )}
    </li>
  )
}
