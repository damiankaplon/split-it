import type {ReactNode} from 'react'
import {AlertCircle, ChevronRight, Loader2, Sparkles, X} from 'lucide-react'
import {useTranslation} from 'react-i18next'
import {useNavigate} from 'react-router'
import {aiImportPath, type AiImportState, recognitionErrorKey} from '@/lib/aiImport'
import {type AiImportJob, dismissAiImport, useAiImportJobs} from '@/lib/aiImportJobs'
import {cn} from '@/lib/utils'

/** Floats under the header while files are recognized in the background, on whichever page the user is. */
export function AiImportNotifications() {
  const jobs = useAiImportJobs()
  return (
    // Always rendered, so screen readers announce the notifications as they come and change
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-20 z-40 flex flex-col items-center gap-2 px-4"
    >
      {jobs.map((job) => (
        <AiImportNotification key={job.id} job={job} />
      ))}
    </div>
  )
}

function AiImportNotification({job}: {job: AiImportJob}) {
  const {t} = useTranslation()
  const navigate = useNavigate()

  if (job.status === 'pending') {
    return (
      <Shell>
        <Content
          icon={<Loader2 className="animate-spin text-volt" />}
          title={t('aiImport.pendingTitle')}
          description={t('aiImport.pendingDescription')}
        />
        {/* Indeterminate: the backend tells nothing about its progress */}
        <div className="absolute inset-x-0 bottom-0 h-1 overflow-hidden bg-hero-line">
          <div className="h-full w-2/5 animate-indeterminate rounded-full bg-volt" />
        </div>
      </Shell>
    )
  }

  if (job.status === 'error') {
    return (
      <Shell>
        <Content
          icon={<AlertCircle className="text-hero-debt" />}
          title={t('aiImport.error')}
          description={t(recognitionErrorKey(job.httpStatus))}
        />
        <DismissButton onClick={() => dismissAiImport(job.id)} />
      </Shell>
    )
  }

  const failedFiles = job.files.filter((file) => file.status === 'failed').length
  const open = () => {
    // The results move to the review page, so the notification has done its job
    dismissAiImport(job.id)
    const state: AiImportState = {files: job.files, currency: job.currency}
    void navigate(aiImportPath(job.projectId), {state})
  }

  return (
    <Shell className="shadow-glow-volt">
      <button
        type="button"
        onClick={open}
        className="flex min-w-0 grow cursor-pointer items-center text-left outline-none hover:bg-white/5 focus-visible:ring-4 focus-visible:ring-volt/40 focus-visible:ring-inset"
      >
        <Content
          icon={<Sparkles className="text-volt" />}
          title={t('aiImport.readyTitle')}
          description={
            failedFiles === 0
              ? t('aiImport.readyDescription')
              : `${t('aiImport.readyDescription')} ${t('aiImport.readyPartial', {count: failedFiles})}`
          }
        />
        <ChevronRight className="mr-1 size-5 shrink-0 text-hero-muted" />
      </button>
      <DismissButton onClick={() => dismissAiImport(job.id)} />
    </Shell>
  )
}

/** Dark in every theme, like the balances hero, so it stands out over any page. */
function Shell({className, children}: {className?: string; children: ReactNode}) {
  return (
    <div
      className={cn(
        'pointer-events-auto relative flex w-full max-w-[420px] overflow-hidden rounded-2xl bg-hero text-hero-foreground shadow-pop duration-300 animate-in fade-in slide-in-from-top-2',
        className,
      )}
    >
      {children}
    </div>
  )
}

function Content({icon, title, description}: {icon: ReactNode; title: string; description: string}) {
  return (
    <span className="flex min-w-0 grow items-start gap-3 py-3.5 pr-2 pl-4 [&_svg]:mt-px [&_svg]:size-5 [&_svg]:shrink-0">
      {icon}
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="font-medium">{title}</span>
        <span className="text-[13px] text-hero-muted">{description}</span>
      </span>
    </span>
  )
}

function DismissButton({onClick}: {onClick: () => void}) {
  const {t} = useTranslation()
  return (
    <button
      type="button"
      aria-label={t('aiImport.dismiss')}
      onClick={onClick}
      className="m-2 shrink-0 cursor-pointer self-start rounded-lg p-1.5 text-hero-muted outline-none hover:bg-white/10 hover:text-hero-foreground focus-visible:ring-4 focus-visible:ring-volt/40"
    >
      <X className="size-4" />
    </button>
  )
}
