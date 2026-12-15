import {useQueries, useQuery, useQueryClient} from '@tanstack/react-query'
import {AlertCircle, Loader2} from 'lucide-react'
import {useTranslation} from 'react-i18next'
import {matchPath, Navigate, useLocation, useNavigate} from 'react-router'
import {createExpense, listTags} from '@/api/expenses'
import {createPersonalExpense, listPersonalTags} from '@/api/personal'
import {invalidatePersonalExpenses, invalidateProjectExpenses} from '@/api/invalidate'
import {listProjects} from '@/api/projects'
import {queryKeys} from '@/api/queryKeys'
import {AiImportLayout} from '@/components/AiImportLayout'
import {Alert, AlertTitle} from '@/components/ui/alert'
import {Card} from '@/components/ui/card'
import {
  type AiImportReviewState,
  type Destination,
  destinationKey,
  type DraftExpense,
  PERSONAL,
  type RecognizedFile,
  tagOf,
} from '@/lib/aiImport'
import {inputValueToInstant} from '@/lib/instants'
import {PERSONAL_TAG_SUGGESTER, projectTagSuggester} from '@/lib/tagSuggestion'
import {AiImportPage} from '@/pages/AiImportPage'

const destinationTagSuggester = (destination: Destination) =>
  destination.kind === 'personal' ? PERSONAL_TAG_SUGGESTER : projectTagSuggester(destination.project.id)

const destinationTagsQuery = (destination: Destination) =>
  destination.kind === 'personal'
    ? {queryKey: queryKeys.personal.tags, queryFn: listPersonalTags}
    : {queryKey: queryKeys.project.tags(destination.project.id), queryFn: () => listTags(destination.project.id)}

export function AiImportReviewPage() {
  const {state, key} = useLocation() as {state: Partial<AiImportReviewState> | null; key: string}

  // The results live only in the navigation state, handed over by the import's notification
  if (!state?.files || state.originPath === undefined) return <Navigate to="/" replace />

  // Keyed by the navigation, so opening another import's results starts its review afresh
  return <AiImportReview key={key} files={state.files} originPath={state.originPath} />
}

function AiImportReview({files, originPath}: {files: RecognizedFile[]; originPath: string}) {
  const {t} = useTranslation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const projects = useQuery({queryKey: queryKeys.projectList, queryFn: listProjects})
  const destinations: Destination[] = projects.data
    ? [PERSONAL, ...projects.data.map((project) => ({kind: 'project' as const, project}))]
    : []
  const tagLists = useQueries({queries: destinations.map(destinationTagsQuery)})
  // A destination whose tags failed to load just offers none
  const tagNames = new Map(destinations.map((destination, i) => [destinationKey(destination), tagLists[i].data ?? []]))

  const backLabel = t('aiImport.back')

  if (projects.isError) {
    return (
      <AiImportLayout backTo={originPath} backLabel={backLabel}>
        <Alert variant="destructive" className="max-w-xl">
          <AlertCircle />
          <AlertTitle>{t('projects.loadError')}</AlertTitle>
        </Alert>
      </AiImportLayout>
    )
  }

  if (projects.isPending || tagLists.some((tags) => tags.isPending)) {
    return (
      <AiImportLayout backTo={originPath} backLabel={backLabel}>
        <Card className="items-center px-6 py-16" role="status" aria-label={t('aiImport.title')}>
          <Loader2 className="size-8 animate-spin text-muted-foreground" />
        </Card>
      </AiImportLayout>
    )
  }

  const originProjectId = matchPath({path: '/projects/:projectId', end: false}, originPath)?.params.projectId
  const defaultDestination =
    destinations.find((destination) => destinationKey(destination) === originProjectId) ?? PERSONAL

  const addExpense = async (draft: DraftExpense) => {
    const expense = {
      title: draft.title.trim(),
      date: inputValueToInstant(draft.dateTimeLocal),
      amount: draft.amountInMinorUnits ?? 0,
      tag: tagOf(draft).trim() || undefined,
    }
    if (draft.destination.kind === 'project') {
      await createExpense(draft.destination.project.id, expense)
      void invalidateProjectExpenses(queryClient, draft.destination.project.id)
    } else {
      await createPersonalExpense({...expense, currency: draft.currency.code})
      void invalidatePersonalExpenses(queryClient)
    }
  }

  return (
    <AiImportLayout backTo={originPath} backLabel={backLabel} subtitle={t('aiImport.subtitle')}>
      <AiImportPage
        destinations={destinations}
        defaultDestination={defaultDestination}
        files={files}
        tags={(destination) => (tagNames.get(destinationKey(destination)) ?? []).map((name) => ({name, color: null}))}
        tagSuggesterOf={destinationTagSuggester}
        onConfirm={addExpense}
        onDone={() => void navigate(originPath)}
      />
    </AiImportLayout>
  )
}
