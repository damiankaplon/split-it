import {
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  TagBadge
} from 'frontend'

export const Project = () => (
  <Card className="max-w-sm">
    <CardHeader>
      <CardTitle>Lisbon trip</CardTitle>
      <CardDescription>4 members · EUR</CardDescription>
      <CardAction>
        <Button variant="outline" size="sm">
          Invite
        </Button>
      </CardAction>
    </CardHeader>
    <CardContent className="flex flex-col gap-1">
      <span className="text-muted-foreground">You are owed</span>
      <span className="font-display text-3xl font-semibold text-owed tabular-nums">€128.40</span>
    </CardContent>
    <CardFooter className="gap-2">
      <Button size="sm">Add expense</Button>
      <Button size="sm" variant="ghost">
        Settle up
      </Button>
    </CardFooter>
  </Card>
)
export const ExpenseList = () => (
  <Card className="max-w-sm gap-0 py-2">
    <CardContent className="flex flex-col divide-y">
      {[
        ['Dinner at Time Out Market', 'Food', '#f97316', '€86.00'],
        ['Tram day passes', 'Transport', '#2457ff', '€27.20'],
        ['Apartment, 3 nights', 'Lodging', '#8b5cf6', '€412.00'],
      ].map(([title, tag, color, amount]) => (
        <div key={title} className="flex items-center justify-between gap-3 py-3">
          <div className="flex min-w-0 flex-col items-start gap-1">
            <span className="truncate font-medium">{title}</span>
            <TagBadge name={tag} color={color} />
          </div>
          <span className="font-mono tabular-nums">{amount}</span>
        </div>
      ))}
    </CardContent>
  </Card>
)
