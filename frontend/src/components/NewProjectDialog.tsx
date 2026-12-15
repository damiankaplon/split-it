import {type FormEvent, useState} from 'react'
import {useMutation, useQueryClient} from '@tanstack/react-query'
import {Plus} from 'lucide-react'
import {useTranslation} from 'react-i18next'
import {createProject} from '@/api/projects'
import {queryKeys} from '@/api/queryKeys'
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
import {PROJECT_CURRENCIES} from '@/lib/money'

const DEFAULT_CURRENCY = 'PLN'

export function NewProjectDialog() {
  const {t, i18n} = useTranslation()
  const queryClient = useQueryClient()
  const currencyNames = new Intl.DisplayNames(i18n.language, {type: 'currency'})
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [currency, setCurrency] = useState(DEFAULT_CURRENCY)
  const create = useMutation({
    mutationFn: () => createProject(name.trim(), currency),
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: queryKeys.projectList})
      onOpenChange(false)
    },
  })
  const submitting = create.isPending
  const error = create.isError ? t('newProject.error') : null

  const onOpenChange = (next: boolean) => {
    setOpen(next)
    if (!next) {
      setName('')
      setCurrency(DEFAULT_CURRENCY)
      create.reset()
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    create.mutate()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button size="lg" className="rounded-lg px-4">
          <Plus />
          {t('newProject.button')}
        </Button>
      </DialogTrigger>
      <DialogContent className="gap-5 sm:max-w-[480px]">
        <form onSubmit={onSubmit} className="contents">
          <DialogHeader className="gap-1.5">
            <DialogTitle>{t('newProject.title')}</DialogTitle>
            <DialogDescription>{t('newProject.description')}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="new-project-name">{t('newProject.nameLabel')}</Label>
            <Input
              id="new-project-name"
              placeholder={t('newProject.namePlaceholder')}
              className="h-11 rounded-lg"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
              required
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="new-project-currency">{t('newProject.currencyLabel')}</Label>
            <select
              id="new-project-currency"
              className="h-11 w-full rounded-lg border border-input bg-transparent px-3 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/20 md:text-sm dark:bg-input/30"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
            >
              {PROJECT_CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {currencyNames.of(code)} ({code})
                </option>
              ))}
            </select>
            <p className="text-[13px] text-muted-foreground">{t('newProject.currencyHint')}</p>
            {error && (
              <p className="text-[13px] text-destructive" role="alert">
                {error}
              </p>
            )}
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" size="lg" className="rounded-lg px-4">
                {t('newProject.cancel')}
              </Button>
            </DialogClose>
            <Button type="submit" size="lg" className="rounded-lg px-4" disabled={submitting || !name.trim()}>
              {t('newProject.submit')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
