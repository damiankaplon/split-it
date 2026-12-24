import {type ReactNode, useState} from 'react'
import {useMutation, useQueryClient} from '@tanstack/react-query'
import {useTranslation} from 'react-i18next'
import {deleteExpense, type Expense} from '@/api/expenses'
import {invalidateProjectExpenses} from '@/api/invalidate'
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

interface DeleteProjectExpenseDialogProps {
  projectId: string
  expense: Expense
  trigger: ReactNode
}

export function DeleteProjectExpenseDialog({projectId, expense, trigger}: DeleteProjectExpenseDialogProps) {
  const {t} = useTranslation()
  const [open, setOpen] = useState(false)
  const queryClient = useQueryClient()
  const remove = useMutation({
    mutationFn: () => deleteExpense(projectId, expense.id),
    onSuccess: () => {
      setOpen(false)
      void invalidateProjectExpenses(queryClient, projectId)
    },
  })
  const error = remove.isError ? t('projectDeleteDialog.error') : null

  const onOpenChange = (next: boolean) => {
    setOpen(next)
    if (next) remove.reset()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="gap-5 sm:max-w-[420px]">
        <DialogHeader className="gap-1.5">
          <DialogTitle>{t('projectDeleteDialog.title')}</DialogTitle>
          <DialogDescription>{t('projectDeleteDialog.description', {title: expense.title})}</DialogDescription>
        </DialogHeader>
        <p className="text-[13px] text-muted-foreground">{t('projectDeleteDialog.debtWarning')}</p>
        {error && (
          <p className="text-[13px] text-destructive" role="alert">
            {error}
          </p>
        )}
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline" size="lg" className="rounded-lg px-4">
              {t('projectDeleteDialog.cancel')}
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
            {t('projectDeleteDialog.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
