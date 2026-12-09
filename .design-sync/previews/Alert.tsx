import {Alert, AlertDescription, AlertTitle} from 'frontend'
import {AlertCircle, Info} from 'lucide-react'

export const Notice = () => (
  <Alert className="max-w-md">
    <Info />
    <AlertTitle>Amounts are shown per currency</AlertTitle>
    <AlertDescription>Totals in PLN and EUR are never added together.</AlertDescription>
  </Alert>
)
export const Error = () => (
  <Alert variant="destructive" className="max-w-md">
    <AlertCircle />
    <AlertTitle>Couldn't load expenses</AlertTitle>
    <AlertDescription>Check your connection and try again.</AlertDescription>
  </Alert>
)
export const TitleOnly = () => (
  <Alert className="max-w-md">
    <Info />
    <AlertTitle>No expenses in this period</AlertTitle>
  </Alert>
)
