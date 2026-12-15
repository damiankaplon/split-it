import {useState} from 'react'
import {useQuery, useQueryClient} from '@tanstack/react-query'
import {useTranslation} from 'react-i18next'
import {Link, useNavigate, useParams} from 'react-router'
import {acceptInvitation, type Invitation, previewInvitation} from '@/api/projects'
import {queryKeys} from '@/api/queryKeys'
import {Button} from '@/components/ui/button'
import {Card} from '@/components/ui/card'

export function JoinPage({username}: {username: string}) {
  const {t} = useTranslation()
  const {projectId = '', token = ''} = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const preview = useQuery({
    queryKey: queryKeys.invitation(projectId, token),
    queryFn: () => previewInvitation({projectId, token}),
  })
  const linkUnusable = preview.isError
  const [joining, setJoining] = useState(false)
  const [joinFailed, setJoinFailed] = useState(false)

  const join = async (invitation: Invitation) => {
    setJoining(true)
    setJoinFailed(false)
    try {
      await acceptInvitation(invitation)
      await queryClient.invalidateQueries({queryKey: queryKeys.projectList})
      navigate(`/projects/${invitation.projectId}`, {replace: true})
    } catch {
      setJoinFailed(true)
      setJoining(false)
    }
  }

  return (
    <div className="flex grow items-center justify-center p-6">
      <Card className="w-full max-w-[440px] gap-6 p-8">
        {preview.isPending && <p className="text-muted-foreground">{t('join.checking')}</p>}

        {linkUnusable && (
          <>
            <div className="flex flex-col gap-2">
              <h1 className="text-[28px] leading-[34px] font-semibold tracking-[-0.025em]">
                {t('join.unavailableTitle')}
              </h1>
              <p className="text-muted-foreground">
                {t('join.invalid')} {t('join.askOwner')}
              </p>
            </div>
            <div className="flex justify-end">
              <Button asChild variant="outline" size="lg" className="rounded-lg px-4">
                <Link to="/">{t('join.goToProjects')}</Link>
              </Button>
            </div>
          </>
        )}

        {preview.isSuccess && (
          <>
            <div className="flex flex-col gap-2">
              <span className="text-[13px] text-muted-foreground">{t('join.invitedTo')}</span>
              <h1 className="text-[28px] leading-[34px] font-semibold tracking-[-0.025em]">
                {preview.data.projectName}
              </h1>
            </div>
            <p className="text-[13px] text-muted-foreground">{t('join.signedInInfo', {username})}</p>
            {joinFailed && (
              <p className="text-[13px] text-destructive" role="alert">
                {t('join.invalid')}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button asChild variant="outline" size="lg" className="rounded-lg px-4">
                <Link to="/">{t('join.notNow')}</Link>
              </Button>
              <Button
                size="lg"
                className="rounded-lg px-4"
                disabled={joining}
                onClick={() => void join({projectId, token})}
              >
                {t('join.join')}
              </Button>
            </div>
          </>
        )}
      </Card>
    </div>
  )
}
