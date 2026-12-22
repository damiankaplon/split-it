import {useEffect, useState} from 'react'
import {type Debt, type OwnBalance, subscribeToDebts} from '@/api/debts'

interface LiveDebts {
  projectId: string
  debts: Debt[] | undefined
  balance: OwnBalance | undefined
  connectionFailed: boolean
}

const notYetConnected = (projectId: string): LiveDebts => ({
  projectId,
  debts: undefined,
  balance: undefined,
  connectionFailed: false,
})

const ofProject = (live: LiveDebts, projectId: string) =>
  live.projectId === projectId ? live : notYetConnected(projectId)

/** The stream is reopened whenever it ends or fails, so `connectionFailed` clears once the server is back. */
export function useLiveDebts(projectId: string): LiveDebts {
  const [live, setLive] = useState(() => notYetConnected(projectId))

  useEffect(
    () =>
      subscribeToDebts(projectId, {
        onDebts: (debts) =>
          setLive((previous) => ({...ofProject(previous, projectId), debts, connectionFailed: false})),
        onBalance: (balance) =>
          setLive((previous) => ({...ofProject(previous, projectId), balance, connectionFailed: false})),
        onConnectionFailed: () => setLive((previous) => ({...ofProject(previous, projectId), connectionFailed: true})),
      }),
    [projectId],
  )

  return ofProject(live, projectId)
}
