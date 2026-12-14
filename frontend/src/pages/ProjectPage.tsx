import {TagBadge} from '@/components/TagBadge'
import {type ReactNode, useEffect, useRef, useState} from 'react'
import {AlertCircle, ArrowLeft, ChevronUp, Pencil, Plus, Search, SlidersHorizontal} from 'lucide-react'
import {useTranslation} from 'react-i18next'
import {Link, useParams, useSearchParams} from 'react-router'
import {ApiError} from '@/api/client'
import {
  type Expense,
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
import {ExpenseDialog} from '@/components/ExpenseDialog'
import {InfiniteScrollTrigger} from '@/components/InfiniteScrollTrigger'
import {InviteDialog} from '@/components/InviteDialog'
import {MonthGroupedList} from '@/components/MonthGroupedList'
import {TagExpensesList} from '@/components/TagExpensesList'
import {TagTotalsCharts} from '@/components/TagTotalsChart'
import {Alert, AlertDescription, AlertTitle} from '@/components/ui/alert'
import {Button} from '@/components/ui/button'
import {Card} from '@/components/ui/card'
import {Input} from '@/components/ui/input'
import {Tabs, TabsContent, TabsList, TabsTrigger} from '@/components/ui/tabs'
import {initials} from '@/lib/initials'
import {type DateRange, dateRangeQuery, EMPTY_DATE_RANGE, isDateRangeSet} from '@/lib/dateRange'
import {formatInstant} from '@/lib/instants'
import {formatAmount} from '@/lib/money'
import {cn} from '@/lib/utils'

const PAGE_SIZE = 10
const SEARCH_DEBOUNCE_MS = 300
const HIGHLIGHT_MS = 2500
const LINKED_EXPENSE_PARAM = 'expense'

const expenseElementId = (expenseId: string) => `expense-${expenseId}`

const expenseListQuery = (
  page: number,
  filters: {title: string; tag: string | null; creator: string | null; dates: DateRange},
) => ({
  page,
  size: PAGE_SIZE,
  title: filters.title,
  tag: filters.tag ?? undefined,
  createdBy: filters.creator ?? undefined,
  ...dateRangeQuery(filters.dates),
})

/** Null when the expense no longer exists in the project. */
const findLinkedExpensePage = (projectId: string, expenseId: string) =>
  locateExpensePage(projectId, expenseId, PAGE_SIZE).catch((e: unknown) => {
    if (e instanceof ApiError && e.status === 404) return null
    throw e
  })

type ProjectState =
  | {status: 'loading'}
  | {status: 'error'; message: string | null}
  | {status: 'loaded'; project: Project; members: ProjectMember[]}

type ExpensesState =
  | {status: 'loading'}
  | {status: 'error'}
  | {status: 'loaded'; items: Expense[]; firstPage: number; lastPage: number; hasNext: boolean; total: number}

// Forbidden and not-found both mean the user can't see this project; other failures show the raw error.
const errorMessage = (e: unknown) =>
  e instanceof ApiError && (e.status === 403 || e.status === 404) ? null : e instanceof Error ? e.message : String(e)

export function ProjectPage({currentUserId}: {currentUserId: string}) {
  const {t} = useTranslation()
  const {projectId = ''} = useParams()
  const [project, setProject] = useState<ProjectState>({status: 'loading'})
  const [tags, setTags] = useState<string[]>([])

  useEffect(() => {
    // There is no single-project endpoint; the list holds only projects the user belongs to.
    Promise.all([listProjects(), listMembers(projectId)])
      .then(([projects, members]) => {
        const found = projects.find((p) => p.id === projectId)
        setProject(found ? {status: 'loaded', project: found, members} : {status: 'error', message: null})
      })
      .catch((e: unknown) => setProject({status: 'error', message: errorMessage(e)}))
    listTags(projectId).then(setTags, () => setTags([]))
  }, [projectId])

  if (project.status === 'loading') {
    return (
      <PageShell>
        <p className="text-muted-foreground">{t('project.loading')}</p>
      </PageShell>
    )
  }

  if (project.status === 'error') {
    return (
      <PageShell>
        <Alert variant="destructive" className="max-w-xl">
          <AlertCircle />
          <AlertTitle>{t('project.loadError')}</AlertTitle>
          <AlertDescription>{project.message ?? t('project.notFound')}</AlertDescription>
        </Alert>
      </PageShell>
    )
  }

  return (
    <ProjectExpenses
      project={project.project}
      members={project.members}
      currentUserId={currentUserId}
      tags={tags}
      onTagsChanged={() => listTags(projectId).then(setTags, () => undefined)}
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
  onTagsChanged: () => void
}

function ProjectExpenses({project, members, currentUserId, tags, onTagsChanged}: ProjectExpensesProps) {
  const {t, i18n} = useTranslation()
  const [searchInput, setSearchInput] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [tag, setTag] = useState<string | null>(null)
  const [creator, setCreator] = useState<string | null>(null)
  const [dates, setDates] = useState<DateRange>(EMPTY_DATE_RANGE)
  const [reloadKey, setReloadKey] = useState(0)
  // Bumped on every expense change, since any amount change recalculates the debts
  const [debtsReloadKey, setDebtsReloadKey] = useState(0)
  const [expenses, setExpenses] = useState<ExpensesState>({status: 'loading'})
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadingEarlier, setLoadingEarlier] = useState(false)
  const [linkHandled, setLinkHandled] = useState(false)
  const [highlightedId, setHighlightedId] = useState<string | null>(null)
  const [total, setTotal] = useState<number | null>(null)
  // Bumped on every expense change, since any of them may move a sum between tags
  const [chartsReloadKey, setChartsReloadKey] = useState(0)
  const [searchParams, setSearchParams] = useSearchParams()
  // The expense a link pointed at; consumed by the first unfiltered load, so a reload or filter change starts afresh
  const linkedExpenseId = useRef(searchParams.get(LINKED_EXPENSE_PARAM))
  const tab = searchParams.get('tab') === 'charts' ? 'charts' : 'feed'

  // Refetched when a filter changes or an expense changes, not with every page
  useEffect(() => {
    let cancelled = false
    getExpensesTotal(project.id, {
      title,
      tag: tag ?? undefined,
      createdBy: creator ?? undefined,
      ...dateRangeQuery(dates),
    }).then(
      (sum) => {
        if (!cancelled) setTotal(sum)
      },
      () => {
        if (!cancelled) setTotal(null)
      },
    )
    return () => {
      cancelled = true
    }
  }, [project.id, title, tag, creator, dates, reloadKey, debtsReloadKey])

  useEffect(() => {
    const timeout = setTimeout(() => setTitle(searchInput.trim()), SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timeout)
  }, [searchInput])

  const filtered = title !== '' || tag !== null || creator !== null || isDateRangeSet(dates)

  const listQuery = (page: number) => expenseListQuery(page, {title, tag, creator, dates})

  // First page, or the one holding the linked expense; refetched whenever a filter changes or an expense is added.
  // Stale results are dropped.
  useEffect(() => {
    let cancelled = false
    const linkedId = filtered ? null : linkedExpenseId.current
    const load = async () => {
      const linkedPage = linkedId ? await findLinkedExpensePage(project.id, linkedId) : null
      const page = await listExpenses(project.id, expenseListQuery(linkedPage ?? 0, {title, tag, creator, dates}))
      if (cancelled) return
      setExpenses({
        status: 'loaded',
        items: page.items,
        firstPage: page.page,
        lastPage: page.page,
        hasNext: page.hasNext,
        total: page.totalElements,
      })
      if (linkedId) {
        linkedExpenseId.current = null
        if (linkedPage !== null) setHighlightedId(linkedId)
        setLinkHandled(true)
      }
    }
    load().catch(() => {
      if (!cancelled) setExpenses({status: 'error'})
    })
    return () => {
      cancelled = true
    }
  }, [project.id, title, tag, creator, dates, filtered, reloadKey])

  // So a reload doesn't open the link again
  useEffect(() => {
    if (!linkHandled || !searchParams.has(LINKED_EXPENSE_PARAM)) return
    setSearchParams(
      (params) => {
        params.delete(LINKED_EXPENSE_PARAM)
        return params
      },
      {replace: true},
    )
  }, [linkHandled, searchParams, setSearchParams])

  useEffect(() => {
    if (!highlightedId) return
    document.getElementById(expenseElementId(highlightedId))?.scrollIntoView({block: 'center'})
    const timeout = setTimeout(() => setHighlightedId(null), HIGHLIGHT_MS)
    return () => clearTimeout(timeout)
  }, [highlightedId])

  const loadMore = async () => {
    if (expenses.status !== 'loaded') return
    setLoadingMore(true)
    try {
      const next = await listExpenses(project.id, listQuery(expenses.lastPage + 1))
      setExpenses((s) =>
        s.status === 'loaded'
          ? {
              ...s,
              items: [...s.items, ...next.items],
              lastPage: next.page,
              hasNext: next.hasNext,
              total: next.totalElements,
            }
          : s,
      )
    } catch {
      setExpenses({status: 'error'})
    } finally {
      setLoadingMore(false)
    }
  }

  const loadEarlier = async () => {
    if (expenses.status !== 'loaded' || expenses.firstPage === 0) return
    setLoadingEarlier(true)
    try {
      const previous = await listExpenses(project.id, listQuery(expenses.firstPage - 1))
      setExpenses((s) =>
        s.status === 'loaded'
          ? {...s, items: [...previous.items, ...s.items], firstPage: previous.page, total: previous.totalElements}
          : s,
      )
    } catch {
      setExpenses({status: 'error'})
    } finally {
      setLoadingEarlier(false)
    }
  }

  const refreshTagsIfNew = (expense: Expense) => {
    if (expense.tag && !tags.some((name) => name.toLowerCase() === expense.tag?.toLowerCase())) onTagsChanged()
  }

  const onCreated = (expense: Expense) => {
    // The list is ordered by date, so the new expense may belong anywhere; reload from the top.
    setReloadKey((k) => k + 1)
    setDebtsReloadKey((k) => k + 1)
    setChartsReloadKey((k) => k + 1)
    refreshTagsIfNew(expense)
  }

  const onUpdated = (before: Expense, after: Expense) => {
    if (after.amount !== before.amount) setDebtsReloadKey((k) => k + 1)
    setChartsReloadKey((k) => k + 1)
    // A new date may move it elsewhere in the list, and new values may no longer match the filters
    if (after.date !== before.date || after.amount !== before.amount || filtered) {
      setReloadKey((k) => k + 1)
    } else {
      setExpenses((s) =>
        s.status === 'loaded' ? {...s, items: s.items.map((item) => (item.id === after.id ? after : item))} : s,
      )
    }
    refreshTagsIfNew(after)
  }

  const memberNames = new Map(members.map((m) => [m.memberId, m.name]))
  const memberName = (userId: string) => memberNames.get(userId) ?? t('project.formerMember')
  const isOwner = project.ownerId === currentUserId

  return (
    <PageShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[28px] leading-[34px] font-semibold tracking-[-0.025em]">{project.name}</h1>
          <p className="text-muted-foreground">
            {t('project.memberCount', {count: members.length})}
            {expenses.status === 'loaded' && !filtered && ` · ${t('project.expenseCount', {count: expenses.total})}`}
            {total !== null &&
              ` · ${t('project.totalExpenses', {amount: formatAmount(total, project.currency, i18n.language)})}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isOwner && <InviteDialog project={project} currentUserId={currentUserId} />}
          <ExpenseDialog
            projectId={project.id}
            currency={project.currency}
            tags={tags}
            onSaved={onCreated}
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
        onValueChange={(value) => setSearchParams(value === 'charts' ? {tab: value} : {}, {replace: true})}
      >
        <TabsList>
          <TabsTrigger value="feed">{t('tabs.feed')}</TabsTrigger>
          <TabsTrigger value="charts">{t('tabs.charts')}</TabsTrigger>
        </TabsList>

        <TabsContent value="charts">
          <TagTotalsCharts
            load={(from, to) =>
              getTotalsByTag(project.id, from, to).then((totals) =>
                totals.map((item) => ({...item, currency: project.currency})),
              )
            }
            reloadKey={chartsReloadKey}
            onMergeTags={async (from, into) => {
              await mergeTags(project.id, from, into)
              setChartsReloadKey((k) => k + 1)
              setReloadKey((k) => k + 1)
              if (tag === from) setTag(null)
              onTagsChanged()
            }}
            initialRange={dates}
            renderTagExpenses={({tag: selected, from, to}) => (
              <TagExpensesList
                tag={selected}
                from={from}
                to={to}
                reloadKey={chartsReloadKey}
                load={(query) => listExpenses(project.id, query)}
                renderItem={(expense) => (
                  <ExpenseRow
                    key={expense.id}
                    expense={expense}
                    author={memberName(expense.createdBy)}
                    isMine={expense.createdBy === currentUserId}
                    currency={project.currency}
                    locale={i18n.language}
                    action={null}
                  />
                )}
              />
            )}
          />
        </TabsContent>

        <TabsContent value="feed">
          <DebtsPanel
            projectId={project.id}
            currency={project.currency}
            currentUserId={currentUserId}
            memberName={memberName}
            reloadKey={debtsReloadKey}
          />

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
                  <select
                    aria-label={t('project.filterByCreator')}
                    className="h-11 max-w-sm rounded-lg border border-input bg-card px-3 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/20 md:text-sm"
                    value={creator ?? ''}
                    onChange={(e) => setCreator(e.target.value === '' ? null : e.target.value)}
                  >
                    <option value="">{t('project.allCreators')}</option>
                    {members.map((m) => (
                      <option key={m.memberId} value={m.memberId}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                )}
                <DateRangeFilter value={dates} onChange={setDates} />
              </>
            )}
          </div>

          {expenses.status === 'loading' && <p className="text-muted-foreground">{t('project.loadingExpenses')}</p>}

          {expenses.status === 'error' && (
            <Alert variant="destructive" className="max-w-xl">
              <AlertCircle />
              <AlertTitle>{t('project.expensesError')}</AlertTitle>
              <AlertDescription>
                <Button
                  variant="link"
                  className="h-auto p-0 text-destructive underline"
                  onClick={() => setReloadKey((k) => k + 1)}
                >
                  {t('project.retry')}
                </Button>
              </AlertDescription>
            </Alert>
          )}

          {expenses.status === 'loaded' && expenses.items.length === 0 && (
            <Card className="items-center gap-2 px-6 py-12 text-center">
              <span className="font-medium">{filtered ? t('project.noMatches') : t('project.noExpenses')}</span>
              {!filtered && <span className="text-muted-foreground">{t('project.noExpensesHint')}</span>}
            </Card>
          )}

          {expenses.status === 'loaded' && expenses.items.length > 0 && (
            <div className="flex flex-col gap-5">
              {expenses.firstPage > 0 && (
                <Button
                  variant="outline"
                  className="self-center rounded-full"
                  disabled={loadingEarlier}
                  onClick={() => void loadEarlier()}
                >
                  {loadingEarlier ? t('project.loadingExpenses') : t('project.loadEarlier')}
                </Button>
              )}
              <Card className="gap-0 py-0">
                <MonthGroupedList
                  items={expenses.items}
                  locale={i18n.language}
                  renderItem={(expense) => (
                    <ExpenseRow
                      key={expense.id}
                      expense={expense}
                      author={memberName(expense.createdBy)}
                      isMine={expense.createdBy === currentUserId}
                      highlighted={expense.id === highlightedId}
                      currency={project.currency}
                      locale={i18n.language}
                      action={
                        <ExpenseDialog
                          projectId={project.id}
                          currency={project.currency}
                          tags={tags}
                          expense={expense}
                          onSaved={(updated) => onUpdated(expense, updated)}
                          trigger={
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="rounded-lg text-muted-foreground"
                              aria-label={t('expenseDialog.edit', {title: expense.title})}
                            >
                              <Pencil />
                            </Button>
                          }
                        />
                      }
                    />
                  )}
                />
              </Card>
              {expenses.hasNext && <InfiniteScrollTrigger loading={loadingMore} onLoadMore={() => void loadMore()} />}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </PageShell>
  )
}

function ExpenseRow({
  expense,
  author,
  isMine,
  highlighted = false,
  currency,
  locale,
  action,
}: {
  expense: Expense
  currency: Currency
  author: string
  isMine: boolean
  highlighted?: boolean
  locale: string
  action: ReactNode
}) {
  const {t} = useTranslation()
  // The backend sends an exact instant, shown in the user's zone
  const date = formatInstant(expense.date, locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
  return (
    <li
      id={expenseElementId(expense.id)}
      className={cn(
        'group rounded-xl px-3 py-2.5 transition-[background-color,box-shadow] duration-700 hover:bg-surface-2',
        highlighted && 'bg-accent ring-2 ring-ring',
      )}
    >
      <div className="flex items-center gap-3">
        <span
          className={cn(
            'inline-flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold',
            // "You" is ink; everyone else is Ion-tinted
            isMine ? 'bg-ink text-on-ink' : 'bg-accent text-accent-foreground',
          )}
          title={author}
        >
          {initials(author)}
        </span>
        <div className="flex min-w-0 grow flex-col gap-0.5">
          <span className="truncate text-[15px] font-medium">{expense.title}</span>
          <span className="flex flex-wrap items-center gap-x-1.5 text-[13px] text-muted-foreground">
            <span>{isMine ? t('project.addedByYou') : t('project.addedBy', {name: author})}</span>
            <span aria-hidden>·</span>
            <span>{date}</span>
          </span>
        </div>
        <span className="shrink-0 font-mono text-[15px] font-medium tracking-[-0.01em] tabular-nums">
          {formatAmount(expense.amount, currency, locale)}
        </span>
        {/* Edit shows on hover and focus, and always on touch screens */}
        {action && (
          <span className="shrink-0 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
            {action}
          </span>
        )}
      </div>
      {/* Row of its own below the amount, so a long tag gets the card's full width; pl-11 = avatar (size-8) + gap-3, to line up with the title */}
      {expense.tag && (
        <div className="flex pt-1.5 pl-11">
          <TagBadge name={expense.tag} color={expense.tagColor} />
        </div>
      )}
    </li>
  )
}
