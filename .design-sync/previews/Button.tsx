import {Button} from 'frontend'
import {Plus, Sparkles, Trash2, UserPlus} from 'lucide-react'

export const Variants = () => (
  <div className="flex flex-wrap items-center gap-3">
    <Button>Add expense</Button>
    <Button variant="outline">Cancel</Button>
    <Button variant="secondary">Settle up</Button>
    <Button variant="ghost">Edit</Button>
    <Button variant="link">View all</Button>
    <Button variant="ink">Confirm</Button>
    <Button variant="destructive">Delete</Button>
  </div>
)
export const WithIcons = () => (
  <div className="flex flex-wrap items-center gap-3">
    <Button>
      <Plus /> New project
    </Button>
    <Button variant="outline">
      <UserPlus /> Invite
    </Button>
    <Button variant="ai">
      <Sparkles /> Import with AI
    </Button>
  </div>
)
export const Sizes = () => (
  <div className="flex flex-wrap items-center gap-3">
    <Button size="xs">Extra small</Button>
    <Button size="sm">Small</Button>
    <Button>Default</Button>
    <Button size="lg">Large</Button>
    <Button size="icon" variant="outline" aria-label="Delete expense">
      <Trash2 />
    </Button>
  </div>
)
export const Disabled = () => (
  <div className="flex gap-3">
    <Button disabled>Saving…</Button>
    <Button variant="outline" disabled>
      Cancel
    </Button>
  </div>
)
