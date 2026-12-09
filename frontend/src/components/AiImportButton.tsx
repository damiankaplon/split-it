import {Sparkles} from 'lucide-react'
import {useTranslation} from 'react-i18next'
import {useLocation} from 'react-router'
import {AiImportDialog} from '@/components/AiImportDialog'
import {Button} from '@/components/ui/button'
import {startAiImport} from '@/lib/aiImportJobs'

export function AiImportButton() {
  const {t} = useTranslation()
  const {pathname} = useLocation()
  return (
    <AiImportDialog
      onUpload={(files) => startAiImport({files, originPath: pathname})}
      trigger={
        <Button
          variant="ai"
          className="fixed right-4 bottom-4 z-30 h-14 rounded-full text-base has-[>svg]:px-5 sm:right-6 sm:bottom-6 [&_svg:not([class*='size-'])]:size-5"
          aria-label={t('aiImport.dialogTitle')}
          title={t('aiImport.dialogTitle')}
        >
          <Sparkles />
          {t('aiImport.button')}
        </Button>
      }
    />
  )
}
