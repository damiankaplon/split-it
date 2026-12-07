import {useEffect, useState} from 'react'
import {AlertCircle, Loader2} from 'lucide-react'
import {useTranslation} from 'react-i18next'
import {Navigate, useLocation, useNavigate, useParams} from 'react-router'
import {ApiError} from '@/api/client'
import {createExpense, listTags} from '@/api/expenses'
import {getProject, type Project} from '@/api/projects'
import {AiImportLayout} from '@/components/AiImportLayout'
import {Alert, AlertTitle} from '@/components/ui/alert'
import {Card} from '@/components/ui/card'
import type {AiImportState, DraftExpense, RecognizedFile} from '@/lib/aiImport'
import {inputValueToInstant} from '@/lib/instants'
import {AiImportPage} from '@/pages/AiImportPage'

export function ProjectAiImportPage() {
  const {projectId} = useParams() as {projectId: string}
  const {state, key} = useLocation() as {state: Partial<AiImportState> | null; key: string}

  // The results live only in the navigation state, handed over by the import's notification
  if (!state?.files) return <Navigate to={`/projects/${projectId}`} replace />

  // Keyed by the navigation, so opening another import's results starts its review afresh
  return <ProjectAiImport key={key} projectId={projectId} files={state.files} />
}

function ProjectAiImport({projectId, files}: {projectId: string; files: RecognizedFile[]}) {
  const {t} = useTranslation()
  const navigate = useNavigate()
  // null: the user can't use this project
  const [project, setProject] = useState<Project | null | undefined>(undefined)
  const [loadFailed, setLoadFailed] = useState(false)
  const [tags, setTags] = useState<string[]>([])

  useEffect(() => {
    let cancelled = false
    getProject(projectId).then(
      (found) => {
        if (!cancelled) setProject(found)
      },
      (e: unknown) => {
        if (cancelled) return
        // Forbidden and not-found both mean the user can't use this project
        if (e instanceof ApiError && (e.status === 403 || e.status === 404)) setProject(null)
        else setLoadFailed(true)
      },
    )
    listTags(projectId).then(setTags, () => setTags([]))
    return () => {
      cancelled = true
    }
  }, [projectId])

  if (project === null) return <Navigate to="/" replace />

  const backPath = `/projects/${projectId}`
  const backLabel = t('aiImport.backToProject')

  if (loadFailed) {
    return (
      <AiImportLayout backTo={backPath} backLabel={backLabel}>
        <Alert variant="destructive" className="max-w-xl">
          <AlertCircle />
          <AlertTitle>{t('project.loadError')}</AlertTitle>
        </Alert>
      </AiImportLayout>
    )
  }

  // Only the project is loaded here; the recognition has already finished
  if (project === undefined) {
    return (
      <AiImportLayout backTo={backPath} backLabel={backLabel}>
        <Card className="items-center px-6 py-16" role="status" aria-label={t('aiImport.title')}>
          <Loader2 className="size-8 animate-spin text-muted-foreground" />
        </Card>
      </AiImportLayout>
    )
  }

  const addExpense = async (draft: DraftExpense) => {
    await createExpense(projectId, {
      title: draft.title.trim(),
      date: inputValueToInstant(draft.date),
      amount: draft.amount ?? 0,
      tag: draft.tag.trim() || undefined,
    })
  }

  return (
    <AiImportLayout backTo={backPath} backLabel={backLabel} subtitle={t('aiImport.subtitle', {project: project.name})}>
      <AiImportPage
        defaultCurrency={project.currency.code}
        allowedCurrencies={[project.currency.code]}
        files={files}
        tags={() => tags.map((name) => ({name, color: null}))}
        onConfirm={addExpense}
        onDone={() => void navigate(backPath)}
      />
    </AiImportLayout>
  )
}
