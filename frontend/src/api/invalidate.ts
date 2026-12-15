import type {QueryClient} from '@tanstack/react-query'
import {queryKeys} from './queryKeys'

/** Every project expense is also each member's personal expense for their split, so savings move with it too. */
export const invalidateProjectExpenses = (queryClient: QueryClient, projectId: string) =>
  Promise.all([
    queryClient.invalidateQueries({queryKey: queryKeys.project.all(projectId)}),
    queryClient.invalidateQueries({queryKey: queryKeys.personal.all}),
    queryClient.invalidateQueries({queryKey: queryKeys.savings.all}),
  ])

/** Savings are what is left of the incomes after the personal expenses. */
export const invalidatePersonalExpenses = (queryClient: QueryClient) =>
  Promise.all([
    queryClient.invalidateQueries({queryKey: queryKeys.personal.all}),
    queryClient.invalidateQueries({queryKey: queryKeys.savings.all}),
  ])

/** A delimiting income starts a savings period, and any income adds to one. */
export const invalidateIncomes = (queryClient: QueryClient) =>
  Promise.all([
    queryClient.invalidateQueries({queryKey: queryKeys.incomes}),
    queryClient.invalidateQueries({queryKey: queryKeys.savings.all}),
  ])
