import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label
} from 'frontend'

export const AddExpense = () => (
  <Dialog defaultOpen>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Add expense</DialogTitle>
        <DialogDescription>Split equally between everyone in Lisbon trip.</DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-2">
        <Label htmlFor="t">Title</Label>
        <Input id="t" defaultValue="Dinner at Time Out Market" />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="a">Amount (EUR)</Label>
        <Input id="a" defaultValue="86.00" />
      </div>
      <DialogFooter>
        <DialogClose asChild>
          <Button variant="outline">Cancel</Button>
        </DialogClose>
        <Button>Save</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
)
