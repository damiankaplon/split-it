import {useEffect, useState} from 'react'
import {type Debt, subscribeToDebts} from '@/api/debts'

interface LiveDebts {
  projectId: string
  debts: Debt[] | undefined
  connectionFailed: boolean
}

const notYetConnected = (projectId: string): LiveDebts => ({projectId, debts: undefined, connectionFailed: false})

/** The stream is reopened whenever it ends or fails, so `connectionFailed` clears once the server is back. */
export function useLiveDebts(projectId: string): LiveDebts {
  const [live, setLive] = useState(() => notYetConnected(projectId))

  useEffect(
    () =>
      subscribeToDebts(projectId, {
        onDebts: (debts) => setLive({projectId, debts, connectionFailed: false}),
        onConnectionFailed: () =>
          setLive((previous) => ({
            ...(previous.projectId === projectId ? previous : notYetConnected(projectId)),
            connectionFailed: true,
          })),
      }),
    [projectId],
  )

  return live.projectId === projectId ? live : notYetConnected(projectId)
}
