import {type ReactNode, useState} from 'react'
import {useMutation, useQueryClient} from '@tanstack/react-query'
import {useTranslation} from 'react-i18next'
import {transferOwnership} from '@/api/projects'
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

interface TransferOwnershipDialogProps {
  projectId: string
  newOwnerId: string
  newOwnerName: string
  trigger: ReactNode
}

export function TransferOwnershipDialog({projectId, newOwnerId, newOwnerName, trigger}: TransferOwnershipDialogProps) {
  const {t} = useTranslation()
  const [open, setOpen] = useState(false)
  const queryClient = useQueryClient()
  const transfer = useMutation({
    mutationFn: () => transferOwnership(projectId, newOwnerId),
    onSuccess: () => {
      setOpen(false)
      void queryClient.invalidateQueries({queryKey: queryKeys.projectList})
    },
  })

  const onOpenChange = (next: boolean) => {
    setOpen(next)
    if (next) transfer.reset()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="gap-5 sm:max-w-[420px]">
        <DialogHeader className="gap-1.5">
          <DialogTitle>{t('transferOwnership.title', {name: newOwnerName})}</DialogTitle>
          <DialogDescription>{t('transferOwnership.description', {name: newOwnerName})}</DialogDescription>
        </DialogHeader>
        {transfer.isError && (
          <p className="text-[13px] text-destructive" role="alert">
            {t('transferOwnership.error')}
          </p>
        )}
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline" size="lg" className="rounded-lg px-4">
              {t('transferOwnership.cancel')}
            </Button>
          </DialogClose>
          <Button
            type="button"
            size="lg"
            className="rounded-lg px-4"
            disabled={transfer.isPending}
            onClick={() => transfer.mutate()}
          >
            {t('transferOwnership.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
