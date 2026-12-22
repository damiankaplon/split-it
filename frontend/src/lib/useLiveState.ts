import {useEffect, useState} from 'react'
import {type LiveListener, subscribeToBalance, subscribeToDebts} from '@/api/debts'

interface LiveState<T> {
  projectId: string
  state: T | undefined
  connectionFailed: boolean
}

const notYetConnected = <T>(projectId: string): LiveState<T> => ({projectId, state: undefined, connectionFailed: false})

const ofProject = <T>(live: LiveState<T>, projectId: string) =>
  live.projectId === projectId ? live : notYetConnected<T>(projectId)

/** The stream is reopened whenever it ends or fails, so `connectionFailed` clears once the server is back. */
function useLiveState<T>(
  projectId: string,
  subscribe: (projectId: string, listener: LiveListener<T>) => () => void,
): LiveState<T> {
  const [live, setLive] = useState(() => notYetConnected<T>(projectId))

  useEffect(
    () =>
      subscribe(projectId, {
        onState: (state) => setLive({projectId, state, connectionFailed: false}),
        onConnectionFailed: () => setLive((previous) => ({...ofProject(previous, projectId), connectionFailed: true})),
      }),
    [projectId, subscribe],
  )

  return ofProject(live, projectId)
}

export function useLiveDebts(projectId: string) {
  const {state, connectionFailed} = useLiveState(projectId, subscribeToDebts)
  return {debts: state, connectionFailed}
}

export function useLiveBalance(projectId: string) {
  const {state, connectionFailed} = useLiveState(projectId, subscribeToBalance)
  return {balance: state, connectionFailed}
}
