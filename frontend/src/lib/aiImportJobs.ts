import {useSyncExternalStore} from 'react'
import {ApiError} from '@/api/client'
import {recognizeExpenses} from '@/api/recognition'
import type {RecognizedFile} from '@/lib/aiImport'

type Outcome =
  | {status: 'done'; files: RecognizedFile[]}
  /** Every file failed; why the first one did */
  | {status: 'error'; httpStatus: number | null}

/**
 * Files being recognized in the background, so the user can keep browsing meanwhile.
 * Jobs live in memory only: a reload drops them.
 */
export type AiImportJob = {
  id: number
  /** Without it the expenses go to the user's personal ones */
  projectId?: string
  /** Personal imports only: the currency assumed when a file's was not recognized */
  currency?: string
} & ({status: 'pending'} | Outcome)

let jobs: readonly AiImportJob[] = []
let nextId = 1
const listeners = new Set<() => void>()

const setJobs = (next: readonly AiImportJob[]) => {
  jobs = next
  listeners.forEach((listener) => listener())
}

/**
 * Uploads each file once, all at the same time, and keeps every file's outcome.
 * It lands on the job, which stays until it is opened or dismissed.
 */
export function startAiImport({files, projectId, currency}: {files: File[]; projectId?: string; currency?: string}) {
  const id = nextId++
  setJobs([...jobs, {id, projectId, currency, status: 'pending'}])
  void Promise.allSettled(files.map(recognizeExpenses)).then((results) => {
    const recognized = results.map((result, index): RecognizedFile =>
      result.status === 'fulfilled'
        ? {name: files[index].name, status: 'recognized', expenses: result.value}
        : {
            name: files[index].name,
            status: 'failed',
            httpStatus: result.reason instanceof ApiError ? result.reason.status : null,
          },
    )
    const failed = recognized.filter((file) => file.status === 'failed')
    const outcome: Outcome =
      failed.length === recognized.length
        ? {status: 'error', httpStatus: failed[0].httpStatus}
        : {status: 'done', files: recognized}
    // A job dismissed meanwhile is gone from the list, so its outcome changes nothing
    setJobs(jobs.map((job) => (job.id === id ? {...job, ...outcome} : job)))
  })
}

export function dismissAiImport(id: number) {
  setJobs(jobs.filter((job) => job.id !== id))
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useAiImportJobs = () => useSyncExternalStore(subscribe, () => jobs)

/** One import at a time: a new one waits until the running one has finished. */
export const useAiImportRunning = () =>
  useSyncExternalStore(subscribe, () => jobs.some((job) => job.status === 'pending'))
