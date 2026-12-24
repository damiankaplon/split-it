import type {ExpenseSort} from '@/api/expenses'
import type {DateRange} from '@/lib/dateRange'

/** What the project feed is filtered by; part of query keys, so it stays plain serialisable data. */
export interface ExpenseFilters {
  title: string
  tag: string | null
  creator: string | null
  dates: DateRange
}

export type PersonalExpenseFilters = Omit<ExpenseFilters, 'creator'>

const project = (projectId: string) => ['project', projectId] as const
const personal = ['personal'] as const
const savings = ['savings'] as const

/**
 * Every query key, so invalidating a prefix never depends on a string typed elsewhere.
 * Each root (project, personal, savings, ...) matches only its own data.
 */
export const queryKeys = {
  projectList: ['projectList'] as const,
  project: {
    all: project,
    members: (projectId: string) => [...project(projectId), 'members'] as const,
    memberTotals: (projectId: string) => [...project(projectId), 'memberTotals'] as const,
    tags: (projectId: string) => [...project(projectId), 'tags'] as const,
    expenses: (projectId: string, filters: ExpenseFilters, sort: ExpenseSort, startPage: number | null) =>
      [...project(projectId), 'expenses', filters, sort, startPage] as const,
    expensesTotal: (projectId: string, filters: ExpenseFilters) =>
      [...project(projectId), 'expensesTotal', filters] as const,
    locate: (projectId: string, expenseId: string | null, sort: ExpenseSort) =>
      [...project(projectId), 'locate', expenseId, sort] as const,
    pendingSettlements: (projectId: string) => [...project(projectId), 'pendingSettlements'] as const,
    settlingHistory: (projectId: string) => [...project(projectId), 'settlingHistory'] as const,
    tagTotals: (projectId: string) => [...project(projectId), 'tagTotals'] as const,
    tagExpenses: (projectId: string) => [...project(projectId), 'tagExpenses'] as const,
  },
  personal: {
    all: personal,
    expenses: (filters: PersonalExpenseFilters) => [...personal, 'expenses', filters] as const,
    total: (filters: PersonalExpenseFilters) => [...personal, 'total', filters] as const,
    tags: [...personal, 'tags'] as const,
    tagTotals: [...personal, 'tagTotals'] as const,
    tagExpenses: [...personal, 'tagExpenses'] as const,
  },
  savings: {
    all: savings,
    range: (days: DateRange) => [...savings, days.from, days.to] as const,
  },
  incomes: ['incomes'] as const,
  invitation: (projectId: string, token: string) => ['invitation', projectId, token] as const,
}

/** A key that a component extends with its own parameters. */
export type QueryKeyPrefix = readonly unknown[]
