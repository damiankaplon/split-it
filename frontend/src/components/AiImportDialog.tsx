import {type FormEvent, type ReactNode, useState} from 'react'
import {useTranslation} from 'react-i18next'
import {Button} from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {Input} from '@/components/ui/input'
import {Label} from '@/components/ui/label'
import {useAiImportRunning} from '@/lib/aiImportJobs'

/** Picks the files to recognize; what happens with them is up to the caller. */
export function AiImportDialog({onUpload, trigger}: {onUpload: (files: File[]) => void; trigger: ReactNode}) {
  const {t} = useTranslation()
  const running = useAiImportRunning()
  const [open, setOpen] = useState(false)
  const [files, setFiles] = useState<File[]>([])

  const onOpenChange = (next: boolean) => {
    setOpen(next)
    if (next) setFiles([])
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (files.length === 0 || running) return
    onUpload(files)
    setOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Merged into the trigger button: blocked while an import is running, wherever it was started */}
      <DialogTrigger asChild disabled={running}>
        {trigger}
      </DialogTrigger>
      <DialogContent className="gap-5 sm:max-w-[480px]">
        <form onSubmit={onSubmit} className="contents">
          <DialogHeader className="gap-1.5">
            <DialogTitle>{t('aiImport.dialogTitle')}</DialogTitle>
            <DialogDescription>{t('aiImport.dialogDescription')}</DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-2">
            <Label htmlFor="ai-import-file">{t('aiImport.fileLabel')}</Label>
            <Input
              id="ai-import-file"
              type="file"
              multiple
              accept="image/jpeg,image/png,image/gif,image/webp,application/pdf,.pdf,text/csv,.csv"
              className="h-11 rounded-lg"
              onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
              required
            />
            <p className="text-[13px] text-muted-foreground">{t('aiImport.fileHint')}</p>
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" size="lg" className="rounded-lg px-4">
                {t('aiImport.cancel')}
              </Button>
            </DialogClose>
            <Button type="submit" size="lg" className="rounded-lg px-4" disabled={files.length === 0}>
              {t('aiImport.upload')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
