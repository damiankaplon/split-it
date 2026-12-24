import {TagBadge} from '@/components/TagBadge'
import {type ReactNode, useEffect, useState} from 'react'
import {hashKey, keepPreviousData, skipToken, useInfiniteQuery, useQuery, useQueryClient} from '@tanstack/react-query'
import {
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react'
import {useTranslation} from 'react-i18next'
import {Link, useParams, useSearchParams} from 'react-router'
import {ApiError} from '@/api/client'
import {invalidateProjectExpenses} from '@/api/invalidate'
import {type ExpenseFilters, queryKeys} from '@/api/queryKeys'
import {
  type Expense,
  type ExpenseSort,
  getExpensesTotal,
  getTotalsByTag,
  listExpenses,
  listTags,
  locateExpensePage,
  mergeTags,
} from '@/api/expenses'
import {type Currency, listMembers, listProjects, type Project, type ProjectMember} from '@/api/projects'
import {DateRangeFilter} from '@/components/DateRangeFilter'
import {DebtsPanel} from '@/components/DebtsPanel'
import {DeleteProjectExpenseDialog} from '@/components/DeleteProjectExpenseDialog'
import {MembersSection} from '@/components/MembersSection'
import {SettlingHistorySection} from '@/components/SettlingHistorySection'
import {ExpenseDialog} from '@/components/ExpenseDialog'
import {ExpenseSortMenu} from '@/components/ExpenseSortMenu'
import {InfiniteScrollTrigger} from '@/components/InfiniteScrollTrigger'
import {InviteDialog} from '@/components/InviteDialog'
import {MonthGroupedList} from '@/components/MonthGroupedList'
import {OwnBalanceOverview} from '@/components/OwnBalanceOverview'
import {TagExpensesList} from '@/components/TagExpensesList'
import {TagTotalsCharts} from '@/components/TagTotalsChart'
import {Alert, AlertDescription, AlertTitle} from '@/components/ui/alert'
import {Button} from '@/components/ui/button'
import {Card} from '@/components/ui/card'
import {Input} from '@/components/ui/input'
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from '@/components/ui/select'
import {Tabs, TabsContent, TabsList, TabsTrigger} from '@/components/ui/tabs'
import {initials} from '@/lib/initials'
import {type DateRange, dateRangeQuery, EMPTY_DATE_RANGE, isDateRangeSet} from '@/lib/dateRange'
import {useDebouncedValue} from '@/lib/useDebouncedValue'
import {formatInstant, isSameDay} from '@/lib/instants'
import {formatAmount, formatAmountWithoutCurrency} from '@/lib/money'
import {cn} from '@/lib/utils'

const PAGE_SIZE = 10
const SEARCH_DEBOUNCE_MS = 300
const HIGHLIGHT_MS = 2500
const LINKED_EXPENSE_PARAM = 'expense'

const expenseElementId = (expenseId: string) => `expense-${expenseId}`

const expenseFilterQuery = (filters: ExpenseFilters) => ({
  title: filters.title,
  tag: filters.tag ?? undefined,
  createdBy: filters.creator ?? undefined,
  ...dateRangeQuery(filters.dates),
})

/** Null when the expense no longer exists in the project. */
const findLinkedExpensePage = (projectId: string, expenseId: string, sort: ExpenseSort) =>
  locateExpensePage(projectId, expenseId, PAGE_SIZE, sort).catch((e: unknown) => {
    if (e instanceof ApiError && e.status === 404) return null
    throw e
  })

/**
 * Page the feed starts at. A link to an expense opens the page holding it: first it is located, then that page
 * loads and the expense is highlighted. Changing the filters or the sort starts again from the top.
 */
type FeedStart =
  | {stage: 'locatingLinked'; expenseId: string}
  | {stage: 'loadingLinked'; page: number; highlight: string | null}
  | {stage: 'loaded'; page: number}

const TOP: FeedStart = {stage: 'loaded', page: 0}

const TABS = ['feed', 'charts', 'members'] as const
type Tab = (typeof TABS)[number]
const DEFAULT_TAB: Tab = 'feed'
const ALL_CREATORS = 'all'

const tabOf = (searchParams: URLSearchParams): Tab => TABS.find((tab) => tab === searchParams.get('tab')) ?? DEFAULT_TAB

// Forbidden and not-found both mean the user can't see this project; other failures show the raw error.
const errorMessage = (e: unknown) =>
  e instanceof ApiError && (e.status === 403 || e.status === 404) ? null : e instanceof Error ? e.message : String(e)

export function ProjectPage({currentUserId}: {currentUserId: string}) {
  const {t} = useTranslation()
  const {projectId = ''} = useParams()
  // There is no single-project endpoint; the list holds only projects the user belongs to.
  const project = useQuery({
    queryKey: queryKeys.projectList,
    queryFn: listProjects,
    select: (projects) => projects.find((p) => p.id === projectId) ?? null,
  })
  const members = useQuery({queryKey: queryKeys.project.members(projectId), queryFn: () => listMembers(projectId)})
  const tags = useQuery({queryKey: queryKeys.project.tags(projectId), queryFn: () => listTags(projectId)})
  const initialLoadError =
    (project.isLoadingError ? project.error : null) ?? (members.isLoadingError ? members.error : null)

  if (initialLoadError === null && (project.isPending || members.isPending)) {
    return (
      <PageShell>
        <p className="text-muted-foreground">{t('project.loading')}</p>
      </PageShell>
    )
  }

  if (initialLoadError !== null || !project.data || !members.data) {
    return (
      <PageShell>
        <Alert variant="destructive" className="max-w-xl">
          <AlertCircle />
          <AlertTitle>{t('project.loadError')}</AlertTitle>
          <AlertDescription>
            {(initialLoadError && errorMessage(initialLoadError)) ?? t('project.notFound')}
          </AlertDescription>
        </Alert>
      </PageShell>
    )
  }

  return (
    <ProjectExpenses
      project={project.data}
      members={members.data}
      currentUserId={currentUserId}
      tags={tags.data ?? []}
    />
  )
}

function PageShell({children}: {children: ReactNode}) {
  const {t} = useTranslation()
  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-6 pt-7 pb-12">
      <Link to="/" className="flex w-fit items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" />
        {t('project.back')}
      </Link>
      {children}
    </main>
  )
}

interface ProjectExpensesProps {
  project: Project
  members: ProjectMember[]
  currentUserId: string
  tags: string[]
}

function ProjectExpenses({project, members, currentUserId, tags}: ProjectExpensesProps) {
  const {t, i18n} = useTranslation()
  const queryClient = useQueryClient()
  const [searchInput, setSearchInput] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const title = useDebouncedValue(searchInput, SEARCH_DEBOUNCE_MS).trim()
  const [tag, setTag] = useState<string | null>(null)
  const [creator, setCreator] = useState<string | null>(null)
  const [dates, setDates] = useState<DateRange>(EMPTY_DATE_RANGE)
  const filters: ExpenseFilters = {title, tag, creator, dates}
  const [sort, setSort] = useState<ExpenseSort>('CREATED_AT')
  const filtered = title !== '' || tag !== null || creator !== null || isDateRangeSet(dates)
  const [highlightedId, setHighlightedId] = useState<string | null>(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const [start, setStart] = useState<FeedStart>(() => {
    const linkedExpenseId = searchParams.get(LINKED_EXPENSE_PARAM)
    return linkedExpenseId ? {stage: 'locatingLinked', expenseId: linkedExpenseId} : TOP
  })
  const [startListing, setStartListing] = useState({filters, sort})
  const tab = tabOf(searchParams)

  const total = useQuery({
    queryKey: queryKeys.project.expensesTotal(project.id, filters),
    queryFn: () => getExpensesTotal(project.id, expenseFilterQuery(filters)),
    placeholderData: keepPreviousData,
  })

  const linkedExpense = useQuery({
    queryKey: queryKeys.project.locate(project.id, start.stage === 'locatingLinked' ? start.expenseId : null, sort),
    queryFn:
      start.stage === 'locatingLinked' ? () => findLinkedExpensePage(project.id, start.expenseId, sort) : skipToken,
  })

  const startPage = start.stage === 'locatingLinked' ? null : start.page
  const expenses = useInfiniteQuery({
    queryKey: queryKeys.project.expenses(project.id, filters, sort, startPage),
    queryFn:
      startPage === null
        ? skipToken
        : ({pageParam}) =>
            listExpenses(project.id, {page: pageParam, size: PAGE_SIZE, sort, ...expenseFilterQuery(filters)}).then(
              (page) => ({...page, sort}),
            ),
    initialPageParam: startPage ?? 0,
    getNextPageParam: (last) => (last.hasNext ? last.page + 1 : undefined),
    getPreviousPageParam: (first) => (first.page > 0 ? first.page - 1 : undefined),
    // The previous filters' and sort's results stay until the new ones arrive
    placeholderData: keepPreviousData,
  })

  if (hashKey([filters, sort]) !== hashKey([startListing.filters, startListing.sort])) {
    setStartListing({filters, sort})
    setStart(TOP)
  }
  if (start.stage === 'locatingLinked' && linkedExpense.isSuccess && linkedExpense.isFetchedAfterMount) {
    const page = linkedExpense.data
    setStart({stage: 'loadingLinked', page: page ?? 0, highlight: page === null ? null : start.expenseId})
  }
  if (start.stage === 'loadingLinked' && expenses.isSuccess && !expenses.isPlaceholderData) {
    setStart({stage: 'loaded', page: start.page})
    setHighlightedId(start.highlight)
  }
  const linkUsed = start.stage === 'loaded'

  // So a reload doesn't open the link again
  useEffect(() => {
    if (!linkUsed || !searchParams.has(LINKED_EXPENSE_PARAM)) return
    setSearchParams(
      (params) => {
        params.delete(LINKED_EXPENSE_PARAM)
        return params
      },
      {replace: true},
    )
  }, [linkUsed, searchParams, setSearchParams])

  useEffect(() => {
    if (!highlightedId) return
    document.getElementById(expenseElementId(highlightedId))?.scrollIntoView({block: 'center'})
    const timeout = setTimeout(() => setHighlightedId(null), HIGHLIGHT_MS)
    return () => clearTimeout(timeout)
  }, [highlightedId])

  const items = expenses.data?.pages.flatMap((page) => page.items) ?? []
  const shownSort = expenses.data?.pages[0]?.sort ?? sort
  const expenseCount = expenses.isSuccess ? expenses.data.pages.at(-1)?.totalElements : undefined
  const listFailed = linkedExpense.isError || expenses.isError

  const memberNames = new Map(members.map((m) => [m.memberId, m.name]))
  const memberName = (userId: string) => memberNames.get(userId) ?? t('project.formerMember')
  const isOwner = project.ownerId === currentUserId
  const canDelete = (expense: Expense) => isOwner || expense.createdBy === currentUserId
  const sharesOf = (expense: Expense): MemberShare[] => {
    const amountsByUser = new Map(expense.shares.map((share) => [share.userId, share.amount]))
    const currentMembers = members.map((m) => ({
      key: m.memberId,
      name: m.name,
      amount: amountsByUser.get(m.memberId) ?? 0,
    }))
    const formerMembers = expense.shares
      .filter((share) => !memberNames.has(share.userId))
      .map((share) => ({key: share.userId, name: memberName(share.userId), amount: share.amount}))
    return [...currentMembers, ...formerMembers]
  }

  return (
    <PageShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[28px] leading-[34px] font-semibold tracking-[-0.025em]">{project.name}</h1>
          <p className="text-muted-foreground">
            {t('project.memberCount', {count: members.length})}
            {expenseCount !== undefined && !filtered && ` · ${t('project.expenseCount', {count: expenseCount})}`}
            {total.isSuccess &&
              ` · ${t('project.totalExpenses', {amount: formatAmount(total.data, project.currency, i18n.language)})}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isOwner && <InviteDialog project={project} currentUserId={currentUserId} />}
          <ExpenseDialog
            projectId={project.id}
            currency={project.currency}
            tags={tags}
            trigger={
              <Button className="rounded-lg">
                <Plus />
                {t('expenseDialog.add')}
              </Button>
            }
          />
        </div>
      </div>

      <Tabs
        value={tab}
        onValueChange={(value) => setSearchParams(value === DEFAULT_TAB ? {} : {tab: value}, {replace: true})}
      >
        <TabsList>
          <TabsTrigger value="feed">{t('tabs.feed')}</TabsTrigger>
          <TabsTrigger value="charts">{t('tabs.charts')}</TabsTrigger>
          <TabsTrigger value="members">{t('tabs.members')}</TabsTrigger>
        </TabsList>

        <TabsContent value="members">
          <DebtsPanel
            projectId={project.id}
            currency={project.currency}
            currentUserId={currentUserId}
            memberName={memberName}
          />
          <SettlingHistorySection
            projectId={project.id}
            currency={project.currency}
            currentUserId={currentUserId}
            memberName={memberName}
          />
          <MembersSection
            projectId={project.id}
            currency={project.currency}
            ownerId={project.ownerId}
            currentUserId={currentUserId}
            memberName={memberName}
          />
        </TabsContent>

        <TabsContent value="charts">
          <TagTotalsCharts
            queryKeyPrefix={queryKeys.project.tagTotals(project.id)}
            load={(from, to) =>
              getTotalsByTag(project.id, from, to).then((totals) =>
                totals.map((item) => ({...item, currency: project.currency})),
              )
            }
            onMergeTags={async (from, into) => {
              await mergeTags(project.id, from, into)
              if (tag === from) setTag(null)
              void invalidateProjectExpenses(queryClient, project.id)
            }}
            initialRange={dates}
            renderTagExpenses={({tag: selected, from, to}) => (
              <TagExpensesList
                queryKeyPrefix={queryKeys.project.tagExpenses(project.id)}
                tag={selected}
                from={from}
                to={to}
                load={(query) => listExpenses(project.id, {...query, sort: 'DATE'})}
                renderItem={(expense) => (
                  <ExpenseRow
                    key={expense.id}
                    expense={expense}
                    author={memberName(expense.createdBy)}
                    isMine={expense.createdBy === currentUserId}
                    currency={project.currency}
                    locale={i18n.language}
                    shares={sharesOf(expense)}
                    action={null}
                  />
                )}
              />
            )}
          />
        </TabsContent>

        <TabsContent value="feed">
          <OwnBalanceOverview projectId={project.id} currency={project.currency} />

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
                {members.length > 1 && (
                  <Select
                    value={creator ?? ALL_CREATORS}
                    onValueChange={(id) => setCreator(id === ALL_CREATORS ? null : id)}
                  >
                    <SelectTrigger aria-label={t('project.filterByCreator')} className="max-w-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL_CREATORS}>{t('project.allCreators')}</SelectItem>
                      {members.map((m) => (
                        <SelectItem key={m.memberId} value={m.memberId}>
                          <span className="truncate">{m.name}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                <DateRangeFilter value={dates} onChange={setDates} />
              </>
            )}
          </div>

          {!listFailed && !expenses.isSuccess && (
            <p className="text-muted-foreground">{t('project.loadingExpenses')}</p>
          )}

          {listFailed && (
            <Alert variant="destructive" className="max-w-xl">
              <AlertCircle />
              <AlertTitle>{t('project.expensesError')}</AlertTitle>
              <AlertDescription>
                <Button
                  variant="link"
                  className="h-auto p-0 text-destructive underline"
                  onClick={() => void (linkedExpense.isError ? linkedExpense.refetch() : expenses.refetch())}
                >
                  {t('project.retry')}
                </Button>
              </AlertDescription>
            </Alert>
          )}

          {expenses.isSuccess && items.length === 0 && (
            <Card className="items-center gap-2 px-6 py-12 text-center">
              <span className="font-medium">{filtered ? t('project.noMatches') : t('project.noExpenses')}</span>
              {!filtered && <span className="text-muted-foreground">{t('project.noExpensesHint')}</span>}
            </Card>
          )}

          {expenses.isSuccess && items.length > 0 && (
            <div className="flex flex-col gap-5">
              {expenses.hasPreviousPage && (
                <Button
                  variant="outline"
                  className="self-center rounded-full"
                  disabled={expenses.isFetchingPreviousPage}
                  onClick={() => void expenses.fetchPreviousPage()}
                >
                  {expenses.isFetchingPreviousPage ? t('project.loadingExpenses') : t('project.loadEarlier')}
                </Button>
              )}
              <Card className="gap-0 py-0">
                <div className="flex px-2 pt-2">
                  <ExpenseSortMenu value={sort} onChange={setSort} />
                </div>
                <MonthGroupedList
                  items={items}
                  locale={i18n.language}
                  dateOf={(expense) => (shownSort === 'CREATED_AT' ? expense.createdAt : expense.date)}
                  renderItem={(expense) => (
                    <ExpenseRow
                      key={expense.id}
                      expense={expense}
                      author={memberName(expense.createdBy)}
                      isMine={expense.createdBy === currentUserId}
                      highlighted={expense.id === highlightedId}
                      currency={project.currency}
                      locale={i18n.language}
                      shares={sharesOf(expense)}
                      action={
                        <>
                          <ExpenseDialog
                            projectId={project.id}
                            currency={project.currency}
                            tags={tags}
                            expense={expense}
                            trigger={
                              <Button
                                variant="ghost"
                                size="icon-xs"
                                className="rounded-lg text-muted-foreground"
                                aria-label={t('expenseDialog.edit', {title: expense.title})}
                              >
                                <Pencil />
                              </Button>
                            }
                          />
                          {canDelete(expense) && (
                            <DeleteProjectExpenseDialog
                              projectId={project.id}
                              expense={expense}
                              trigger={
                                <Button
                                  variant="ghost"
                                  size="icon-xs"
                                  className="rounded-lg text-muted-foreground hover:text-destructive"
                                  aria-label={t('projectDeleteDialog.trigger', {title: expense.title})}
                                >
                                  <Trash2 />
                                </Button>
                              }
                            />
                          )}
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
    </PageShell>
  )
}

interface MemberShare {
  key: string
  name: string
  amount: number
}

function ExpenseRow({
  expense,
  author,
  isMine,
  highlighted = false,
  currency,
  locale,
  shares,
  action,
}: {
  expense: Expense
  currency: Currency
  author: string
  isMine: boolean
  highlighted?: boolean
  locale: string
  shares: MemberShare[]
  action: ReactNode
}) {
  const {t} = useTranslation()
  const [expanded, setExpanded] = useState(false)
  const sharesId = `${expenseElementId(expense.id)}-shares`
  // The backend sends an exact instant, shown in the user's zone
  const dateTimeFormat = {dateStyle: 'medium', timeStyle: 'short'} as const
  const date = formatInstant(expense.date, locale, dateTimeFormat)
  const addedAt = formatInstant(expense.createdAt, locale, dateTimeFormat)
  const addedOnAnotherDay = !isSameDay(expense.createdAt, expense.date)
  return (
    <li
      id={expenseElementId(expense.id)}
      className={cn(
        'group rounded-xl px-3 py-2.5 transition-[background-color,box-shadow] duration-700 hover:bg-surface-2',
        highlighted && 'bg-accent ring-2 ring-ring',
      )}
    >
      <div className="flex items-start gap-1.5">
        {/* Grid: title and amount on top, then the date beside the avatar, then the tag; the date and tag run under
            the amount to the row's end */}
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={sharesId}
          className="grid min-w-0 grow cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-0.5 text-left outline-none focus-visible:ring-4 focus-visible:ring-ring/20"
          onClick={() => setExpanded((open) => !open)}
        >
          <span className="col-start-2 row-start-1 truncate text-[15px] leading-6 font-medium">{expense.title}</span>
          <span className="col-start-3 row-start-1 font-mono text-[15px] font-medium tracking-[-0.01em] tabular-nums">
            {formatAmount(expense.amount, currency, locale)}
          </span>
          <ChevronDown
            aria-hidden
            className={cn(
              'col-start-4 row-start-1 size-4 text-muted-foreground transition-transform',
              expanded && 'rotate-180',
            )}
          />
          <span
            className={cn(
              'col-start-1 row-span-2 row-start-2 inline-flex size-8 items-center justify-center rounded-full text-[11px] font-semibold',
              // "You" is ink; everyone else is Ion-tinted
              isMine ? 'bg-ink text-on-ink' : 'bg-accent text-accent-foreground',
            )}
            title={author}
          >
            {initials(author)}
          </span>
          {/* Seen only as the avatar's initials */}
          <span className="sr-only">{isMine ? t('project.addedByYou') : t('project.addedBy', {name: author})}</span>
          <span className="col-span-3 col-start-2 row-span-2 row-start-2 flex min-w-0 flex-col text-[13px] text-muted-foreground">
            <span className="truncate">{date}</span>
            {addedOnAnotherDay && <span>{t('project.addedOn', {date: addedAt})}</span>}
          </span>
          {/* Spans to the row's end, so a long tag gets the width the amount column leaves empty */}
          {expense.tag && (
            <span className="col-span-3 col-start-2 row-start-4 flex min-w-0 pt-1">
              <TagBadge name={expense.tag} color={expense.tagColor} />
            </span>
          )}
        </button>
        {/* Edit and delete show on hover and focus, and always on touch screens. It cannot share the chevron's grid cell, since
            a button cannot sit inside the row's toggle button; size-6 matches the title line's leading-6, so both
            centre on it */}
        {action && (
          <span className="flex shrink-0 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
            {action}
          </span>
        )}
      </div>
      {expanded && (
        <table id={sharesId} className="mt-2 ml-11 text-[13px]">
          <tbody>
            {shares.map((share) => (
              <tr key={share.key}>
                <th
                  scope="row"
                  className="max-w-48 py-0.5 pr-3 text-right font-normal break-words text-muted-foreground"
                >
                  {share.name}
                </th>
                <td className="py-0.5 text-right font-mono tabular-nums">
                  {formatAmountWithoutCurrency(share.amount, currency, locale)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </li>
  )
}
