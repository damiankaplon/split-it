import {StrictMode} from 'react'
import {createRoot} from 'react-dom/client'
import {BrowserRouter} from 'react-router'
import {notifyManager, QueryClient, QueryClientProvider} from '@tanstack/react-query'
import './index.css'
import './i18n'
import App from './App.tsx'
import {AuthProvider} from './auth/AuthContext.tsx'

// A pending save reaches React before the next click, so a double click on a dialog's submit saves once
notifyManager.setScheduler(queueMicrotask)

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // A failed load shows its error at once instead of after retries with backoff
      retry: false,
      // Nothing reloads on focus; an infinite list would refetch every page it has open
      refetchOnWindowFocus: false,
    },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <BrowserRouter>
        <QueryClientProvider client={queryClient}>
          <App />
        </QueryClientProvider>
      </BrowserRouter>
    </AuthProvider>
  </StrictMode>,
)
