import type {ReactNode} from 'react'
import {ArrowLeft, Sparkles} from 'lucide-react'
import {useTranslation} from 'react-i18next'
import {Link} from 'react-router'

/** The frame of an import's review: the way back and, once there's something to review, the heading. */
export function AiImportLayout({
  backTo,
  backLabel,
  subtitle,
  children,
}: {
  backTo: string
  backLabel: string
  subtitle?: string
  children: ReactNode
}) {
  const {t} = useTranslation()
  return (
    <main className="mx-auto flex w-full max-w-[900px] flex-col gap-6 px-6 pt-7 pb-12">
      <Link
        to={backTo}
        className="flex w-fit items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" />
        {backLabel}
      </Link>
      {subtitle !== undefined && (
        <div className="flex flex-col gap-1">
          <h1 className="flex items-center gap-2 text-[28px] leading-[34px] font-semibold tracking-[-0.025em]">
            <Sparkles className="size-6" />
            {t('aiImport.title')}
          </h1>
          <p className="text-muted-foreground">{subtitle}</p>
        </div>
      )}
      {children}
    </main>
  )
}
