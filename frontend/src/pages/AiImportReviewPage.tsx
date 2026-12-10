import {useEffect, useState} from 'react'
import {AlertCircle, Loader2} from 'lucide-react'
import {useTranslation} from 'react-i18next'
import {matchPath, Navigate, useLocation, useNavigate} from 'react-router'
import {createExpense, listTags, suggestTags} from '@/api/expenses'
import {createPersonalExpense, listPersonalTags, suggestPersonalTags} from '@/api/personal'
import {listProjects} from '@/api/projects'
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
import {AiImportPage} from '@/pages/AiImportPage'

interface Destinations {
  all: Destination[]
  tagNames: Record<string, string[]>
}

const suggestDestinationTags = (destination: Destination) =>
  destination.kind === 'personal'
    ? suggestPersonalTags
    : (titles: string[]) => suggestTags(destination.project.id, titles)

const listDestinationTags = (destination: Destination) =>
  destination.kind === 'personal' ? listPersonalTags() : listTags(destination.project.id)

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
  const [destinations, setDestinations] = useState<Destinations | undefined>(undefined)
  const [loadFailed, setLoadFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const projects = await listProjects()
      const all: Destination[] = [PERSONAL, ...projects.map((project) => ({kind: 'project' as const, project}))]
      const names = await Promise.all(all.map((destination) => listDestinationTags(destination).catch(() => [])))
      return {all, tagNames: Object.fromEntries(all.map((destination, i) => [destinationKey(destination), names[i]]))}
    }
    load().then(
      (loaded) => {
        if (!cancelled) setDestinations(loaded)
      },
      () => {
        if (!cancelled) setLoadFailed(true)
      },
    )
    return () => {
      cancelled = true
    }
  }, [])

  const backLabel = t('aiImport.back')

  if (loadFailed) {
    return (
      <AiImportLayout backTo={originPath} backLabel={backLabel}>
        <Alert variant="destructive" className="max-w-xl">
          <AlertCircle />
          <AlertTitle>{t('projects.loadError')}</AlertTitle>
        </Alert>
      </AiImportLayout>
    )
  }

  if (destinations === undefined) {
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
    destinations.all.find((destination) => destinationKey(destination) === originProjectId) ?? PERSONAL

  const addExpense = async (draft: DraftExpense) => {
    const expense = {
      title: draft.title.trim(),
      date: inputValueToInstant(draft.dateTimeLocal),
      amount: draft.amountInMinorUnits ?? 0,
      tag: tagOf(draft).trim() || undefined,
    }
    if (draft.destination.kind === 'project') await createExpense(draft.destination.project.id, expense)
    else await createPersonalExpense({...expense, currency: draft.currency.code})
  }

  return (
    <AiImportLayout backTo={originPath} backLabel={backLabel} subtitle={t('aiImport.subtitle')}>
      <AiImportPage
        destinations={destinations.all}
        defaultDestination={defaultDestination}
        files={files}
        tags={(destination) =>
          (destinations.tagNames[destinationKey(destination)] ?? []).map((name) => ({name, color: null}))
        }
        suggestTags={suggestDestinationTags}
        onConfirm={addExpense}
        onDone={() => void navigate(originPath)}
      />
    </AiImportLayout>
  )
}
