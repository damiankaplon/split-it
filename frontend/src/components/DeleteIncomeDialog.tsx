import {type ReactNode, useState} from 'react'
import {useMutation, useQueryClient} from '@tanstack/react-query'
import {useTranslation} from 'react-i18next'
import {invalidateIncomes} from '@/api/invalidate'
import {deleteIncome, type Income} from '@/api/personal'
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

interface DeleteIncomeDialogProps {
  income: Income
  /** Element that opens the dialog. */
  trigger: ReactNode
}

export function DeleteIncomeDialog({income, trigger}: DeleteIncomeDialogProps) {
  const {t} = useTranslation()
  const [open, setOpen] = useState(false)
  const queryClient = useQueryClient()
  const remove = useMutation({
    mutationFn: () => deleteIncome(income.id),
    onSuccess: () => {
      setOpen(false)
      void invalidateIncomes(queryClient)
    },
  })
  const error = remove.isError ? t('incomeDeleteDialog.error') : null

  const onOpenChange = (next: boolean) => {
    setOpen(next)
    if (next) remove.reset()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="gap-5 sm:max-w-[420px]">
        <DialogHeader className="gap-1.5">
          <DialogTitle>{t('incomeDeleteDialog.title')}</DialogTitle>
          <DialogDescription>{t('incomeDeleteDialog.description', {title: income.title})}</DialogDescription>
        </DialogHeader>
        {error && (
          <p className="text-[13px] text-destructive" role="alert">
            {error}
          </p>
        )}
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline" size="lg" className="rounded-lg px-4">
              {t('incomeDeleteDialog.cancel')}
            </Button>
          </DialogClose>
          <Button
            type="button"
            variant="destructive"
            size="lg"
            className="rounded-lg px-4"
            disabled={remove.isPending}
            onClick={() => remove.mutate()}
          >
            {t('incomeDeleteDialog.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
