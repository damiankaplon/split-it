import {createEventSource} from 'eventsource-client'
import {apiFetch, apiUrl, authorizedStreamFetch} from './client'

/** `debtorId` owes `creditorId` the `amount` in minor units, under an equal split of all expenses. */
export interface Debt {
  debtorId: string
  creditorId: string
  amount: number
}

/**
 * A debtor's declaration that they paid `amount` outside the app. The debt goes down only once
 * the creditor confirms receiving it.
 */
export interface Settlement {
  id: string
  debtorId: string
  creditorId: string
  amount: number
  status: 'PENDING' | 'CONFIRMED' | 'REJECTED' | 'CANCELLED'
  createdAt: string
}

export interface ConfirmedSettlement {
  id: string
  debtorId: string
  creditorId: string
  amount: number
  confirmedAt: string
}

/** In minor units: positive means the group owes the current user, negative that they owe the group. */
export interface OwnBalance {
  amount: number
}

export interface LiveListener<T> {
  onState: (state: T) => void
  onConnectionFailed: () => void
}

/**
 * Sends the state at once and after every change. Reconnects by itself, so `onState` follows `onConnectionFailed`
 * once the server is back. Returns what closes it.
 */
function subscribeToProjectState<T>(path: string, eventName: string, {onState, onConnectionFailed}: LiveListener<T>) {
  const stream = createEventSource({
    url: apiUrl(path),
    fetch: authorizedStreamFetch(onConnectionFailed),
    onMessage: ({event, data}) => {
      if (event === eventName) onState(JSON.parse(data) as T)
    },
  })
  return () => stream.close()
}

/** The current user's open debts in the project, biggest first. */
export const subscribeToDebts = (projectId: string, listener: LiveListener<Debt[]>) =>
  subscribeToProjectState(`/projects/${projectId}/debts/live`, 'debts', listener)

export const subscribeToBalance = (projectId: string, listener: LiveListener<OwnBalance>) =>
  subscribeToProjectState(`/projects/${projectId}/balance/live`, 'balance', listener)

/** Pending settlements the current user requested or has to confirm. */
export const listPendingSettlements = (projectId: string) =>
  apiFetch<Settlement[]>(`/projects/${projectId}/settlements`)

export const listConfirmedSettlements = (projectId: string) =>
  apiFetch<ConfirmedSettlement[]>(`/projects/${projectId}/settlements/confirmed`)

/**
 * The current user asks `creditorId` to confirm receiving `amount`. The backend doesn't check it against
 * the debt (confirming does), so callers keep it at most the debt.
 * Fails with 409 when a request to that creditor already awaits confirmation.
 */
export const requestSettlement = (projectId: string, creditorId: string, amount: number) =>
  apiFetch<Settlement>(`/projects/${projectId}/settlements`, {
    method: 'POST',
    body: JSON.stringify({creditorId, amount}),
  })

/**
 * `confirm` and `reject` are for the creditor, `cancel` for the debtor; anyone else gets 404.
 * Confirming fails with 409 when the debt has meanwhile become smaller than the declared amount.
 */
export const resolveSettlement = (settlementId: string, action: 'confirm' | 'reject' | 'cancel') =>
  apiFetch<Settlement>(`/settlements/${settlementId}/${action}`, {method: 'POST'})
