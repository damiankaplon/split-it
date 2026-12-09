import {Input, Label} from 'frontend'

export const Field = () => (
  <div className="flex max-w-xs flex-col gap-2">
    <Label htmlFor="title">Title</Label>
    <Input id="title" placeholder="Dinner, tickets, groceries…" />
  </div>
)
export const Filled = () => (
  <div className="flex max-w-xs flex-col gap-2">
    <Label htmlFor="amount">Amount (EUR)</Label>
    <Input id="amount" inputMode="decimal" defaultValue="86.00" />
  </div>
)
export const Invalid = () => (
  <div className="flex max-w-xs flex-col gap-2">
    <Label htmlFor="bad">Amount (EUR)</Label>
    <Input id="bad" defaultValue="12.345" aria-invalid />
    <span className="text-sm text-destructive">Use at most 2 decimal places.</span>
  </div>
)
export const Disabled = () => (
  <Input className="max-w-xs" disabled defaultValue="https://splitit.example/join/abc123" aria-label="Invite link" />
)
