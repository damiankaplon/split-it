import {type ReactNode, useState} from 'react'
import {useMutation, useQueryClient} from '@tanstack/react-query'
import {useTranslation} from 'react-i18next'
import {invalidatePersonalExpenses} from '@/api/invalidate'
import {deletePersonalExpense, type PersonalExpense} from '@/api/personal'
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

interface DeletePersonalExpenseDialogProps {
  expense: PersonalExpense
  /** Element that opens the dialog. */
  trigger: ReactNode
}

export function DeletePersonalExpenseDialog({expense, trigger}: DeletePersonalExpenseDialogProps) {
  const {t} = useTranslation()
  const [open, setOpen] = useState(false)
  const queryClient = useQueryClient()
  const remove = useMutation({
    mutationFn: () => deletePersonalExpense(expense.id),
    onSuccess: () => {
      setOpen(false)
      void invalidatePersonalExpenses(queryClient)
    },
  })
  const error = remove.isError ? t('personalDeleteDialog.error') : null

  const onOpenChange = (next: boolean) => {
    setOpen(next)
    if (next) remove.reset()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="gap-5 sm:max-w-[420px]">
        <DialogHeader className="gap-1.5">
          <DialogTitle>{t('personalDeleteDialog.title')}</DialogTitle>
          <DialogDescription>{t('personalDeleteDialog.description', {title: expense.title})}</DialogDescription>
        </DialogHeader>
        {error && (
          <p className="text-[13px] text-destructive" role="alert">
            {error}
          </p>
        )}
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline" size="lg" className="rounded-lg px-4">
              {t('personalDeleteDialog.cancel')}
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
            {t('personalDeleteDialog.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
