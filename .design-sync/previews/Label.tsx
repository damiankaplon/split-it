import {Input, Label} from 'frontend'

export const WithControl = () => (
  <div className="flex max-w-xs flex-col gap-2">
    <Label htmlFor="name">Project name</Label>
    <Input id="name" defaultValue="Lisbon trip" />
  </div>
)
export const WithCheckbox = () => (
  <Label>
    <input type="checkbox" defaultChecked className="size-4 accent-primary" /> Split equally
  </Label>
)
