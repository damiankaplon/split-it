import {lazy, Suspense} from 'react'
import {Navigate, Route, Routes} from 'react-router'
import {useAuth} from '@/auth/AuthContext'
import {AiImportButton} from '@/components/AiImportButton'
import {AiImportNotifications} from '@/components/AiImportNotifications'
import {AppHeader} from '@/components/AppHeader'
import {SignInPage} from '@/pages/SignInPage'

const AiImportReviewPage = lazy(() =>
  import('@/pages/AiImportReviewPage').then((m) => ({default: m.AiImportReviewPage})),
)
const JoinPage = lazy(() => import('@/pages/JoinPage').then((m) => ({default: m.JoinPage})))
const PersonalExpensesPage = lazy(() =>
  import('@/pages/PersonalExpensesPage').then((m) => ({default: m.PersonalExpensesPage})),
)
const ProjectPage = lazy(() => import('@/pages/ProjectPage').then((m) => ({default: m.ProjectPage})))
const ProjectsPage = lazy(() => import('@/pages/ProjectsPage').then((m) => ({default: m.ProjectsPage})))
const SavingsPage = lazy(() => import('@/pages/SavingsPage').then((m) => ({default: m.SavingsPage})))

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
      <AiImportButton />
      <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={<ProjectsPage currentUserId={state.userId} />} />
          <Route path="/personal" element={<PersonalExpensesPage />} />
          <Route path="/savings" element={<SavingsPage />} />
          <Route path="/ai-import" element={<AiImportReviewPage />} />
          <Route path="/projects/:projectId" element={<ProjectPage currentUserId={state.userId} />} />
          <Route path="/join/:projectId/:token" element={<JoinPage username={state.username} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </div>
  )
}

export default App
