import type {Currency} from '@/api/projects'
import type {RecognizedExpense} from '@/api/recognition'

/** One uploaded file's outcome. A failed one keeps the HTTP status that tells why; none when no response came. */
export type RecognizedFile =
  | {name: string; status: 'recognized'; expenses: RecognizedExpense[]}
  | {name: string; status: 'failed'; httpStatus: number | null}

/** The translation key explaining why a file couldn't be recognized */
export const recognitionErrorKey = (httpStatus: number | null) =>
  httpStatus === 415
    ? ('aiImport.errorUnsupported' as const)
    : httpStatus === 413
      ? ('aiImport.errorTooLarge' as const)
      : ('aiImport.errorGeneric' as const)

/** What the review page gets through the router: the files were recognized in the background beforehand. */
export interface AiImportState {
  /** In the order they were picked */
  files: RecognizedFile[]
  /** Personal imports only: the currency assumed when a file's was not recognized */
  currency?: string
}

/** A project's import page, or the personal one without a project. */
export const aiImportPath = (projectId?: string) =>
  projectId === undefined ? '/personal/ai-import' : `/projects/${projectId}/ai-import`

/** A recognized expense awaiting confirmation; empty details have to be filled in before it can be added. */
export interface DraftExpense {
  key: string
  /** Index of the file it was recognized in; names may repeat (e.g. photos all called image.jpg) */
  file: number
  title: string
  /** Minor units of [currency]; undefined when not recognized */
  amount: number | undefined
  /** The file's currency, or the project's when the file's was not recognized */
  currency: Currency
  /** datetime-local value; empty when not recognized */
  date: string
  tag: string
}

export const isComplete = (draft: DraftExpense) =>
  draft.title.trim() !== '' && draft.amount !== undefined && draft.amount > 0 && draft.date !== ''
