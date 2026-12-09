import {Card, CardContent, Tabs, TabsContent, TabsList, TabsTrigger} from 'frontend'

export const ProjectViews = () => (
  <Tabs defaultValue="expenses" className="max-w-sm">
    <TabsList>
      <TabsTrigger value="expenses">Expenses</TabsTrigger>
      <TabsTrigger value="balances">Balances</TabsTrigger>
      <TabsTrigger value="charts">Charts</TabsTrigger>
    </TabsList>
    <TabsContent value="expenses">
      <Card>
        <CardContent>12 expenses · €1,204.60 total</CardContent>
      </Card>
    </TabsContent>
  </Tabs>
)
export const DisabledTab = () => (
  <Tabs defaultValue="mine">
    <TabsList>
      <TabsTrigger value="mine">Personal</TabsTrigger>
      <TabsTrigger value="savings">Savings</TabsTrigger>
      <TabsTrigger value="reports" disabled>
        Reports
      </TabsTrigger>
    </TabsList>
  </Tabs>
)
