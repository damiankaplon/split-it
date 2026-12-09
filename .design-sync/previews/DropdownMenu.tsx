import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from 'frontend'
import {LogOut, Pencil, Trash2} from 'lucide-react'

export const AccountMenu = () => (
  <DropdownMenu defaultOpen modal={false}>
    <DropdownMenuTrigger asChild>
      <Button variant="outline">Menu</Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="start" className="w-52">
      <DropdownMenuItem>
        <Pencil /> Edit expense
      </DropdownMenuItem>
      <DropdownMenuItem variant="destructive">
        <Trash2 /> Delete expense
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuLabel>Language</DropdownMenuLabel>
      <DropdownMenuRadioGroup value="en">
        <DropdownMenuRadioItem value="en">English</DropdownMenuRadioItem>
        <DropdownMenuRadioItem value="pl">Polski</DropdownMenuRadioItem>
      </DropdownMenuRadioGroup>
      <DropdownMenuSeparator />
      <DropdownMenuItem>
        <LogOut /> Sign out
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
)
