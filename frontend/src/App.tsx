import {Navigate, Route, Routes} from 'react-router'
import {useAuth} from '@/auth/AuthContext'
import {AiImportNotifications} from '@/components/AiImportNotifications'
import {AppHeader} from '@/components/AppHeader'
import {JoinPage} from '@/pages/JoinPage'
import {PersonalAiImportPage} from '@/pages/PersonalAiImportPage'
import {PersonalExpensesPage} from '@/pages/PersonalExpensesPage'
import {ProjectAiImportPage} from '@/pages/ProjectAiImportPage'
import {ProjectPage} from '@/pages/ProjectPage'
import {ProjectsPage} from '@/pages/ProjectsPage'
import {SavingsPage} from '@/pages/SavingsPage'
import {SignInPage} from '@/pages/SignInPage'

function App() {
  const {state, login, logout} = useAuth()

  if (state.status === 'loading') return null

  if (state.status !== 'authenticated') {
    // Keycloak redirects back to the current URL, so e.g. an invite link survives sign-in.
    return <SignInPage onSignIn={() => void login()} keycloakUnavailable={state.status === 'error'} />
  }

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader username={state.username} onSignOut={() => void logout()} />
      <AiImportNotifications />
      <Routes>
        <Route path="/" element={<ProjectsPage currentUserId={state.userId} />} />
        <Route path="/personal" element={<PersonalExpensesPage />} />
        <Route path="/savings" element={<SavingsPage />} />
        <Route path="/personal/ai-import" element={<PersonalAiImportPage />} />
        <Route path="/projects/:projectId/ai-import" element={<ProjectAiImportPage />} />
        <Route path="/projects/:projectId" element={<ProjectPage currentUserId={state.userId} />} />
        <Route path="/join/:projectId/:token" element={<JoinPage username={state.username} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  )
}

export default App
