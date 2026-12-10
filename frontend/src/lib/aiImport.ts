import type {Currency, Project} from '@/api/projects'
import type {RecognizedExpense} from '@/api/recognition'
import type {SuggestedTag} from '@/api/expenses'

export type RecognizedFile =
  | {name: string; status: 'recognized'; expenses: RecognizedExpense[]}
  | {name: string; status: 'failed'; httpStatus: number | null}

export const recognitionErrorKey = (httpStatus: number | null) =>
  httpStatus === 415
    ? ('aiImport.errorUnsupported' as const)
    : httpStatus === 413
      ? ('aiImport.errorTooLarge' as const)
      : ('aiImport.errorGeneric' as const)

export type Destination = {kind: 'personal'} | {kind: 'project'; project: Project}

export const PERSONAL: Destination = {kind: 'personal'}

export const acceptsCurrency = (destination: Destination, currency: Currency) =>
  destination.kind === 'personal' || destination.project.currency.code === currency.code

export const destinationKey = (destination: Destination) =>
  destination.kind === 'personal' ? 'personal' : destination.project.id

export interface AiImportReviewState {
  files: RecognizedFile[]
  originPath: string
}

export interface DraftExpense {
  key: string
  fileIndex: number
  title: string
  amountInMinorUnits: number | undefined
  currency: Currency
  recognizedCurrency: Currency
  dateTimeLocal: string
  typedTag: string | null
  suggestedTag: SuggestedTag | null
  destination: Destination
}

export const isComplete = (draft: DraftExpense) =>
  draft.title.trim() !== '' &&
  draft.amountInMinorUnits !== undefined &&
  draft.amountInMinorUnits > 0 &&
  draft.dateTimeLocal !== ''

export const tagOf = (draft: DraftExpense) => draft.typedTag ?? draft.suggestedTag?.name ?? ''
