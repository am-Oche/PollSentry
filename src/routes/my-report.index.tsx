import { createFileRoute, Link } from '@tanstack/react-router'
import { Megaphone } from 'lucide-react'
import { useLanguage } from '@/context/language-provider'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'
import { MyReports } from '@/components/my-reports'
import { PageHeading } from '@/components/page-heading'
import { WithdrawReport } from '@/components/withdraw-report'

export const Route = createFileRoute('/my-report/')({
  component: MyReportList,
})

/** Every report this person sent, and the private way to take one back */
function MyReportList() {
  const { t } = useLanguage()
  const { user } = useSession()
  return (
    <div className='mx-auto max-w-2xl space-y-8'>
      <PageHeading title={t('My Report', 'My Report')}>
        {t(
          'Follow what you reported. Nobody else sees this page.',
          'Follow wetin you report. Nobody else dey see this page.'
        )}
      </PageHeading>
      {user ? (
        <MyReports page />
      ) : (
        <section className='border-y py-5'>
          <p>
            {t(
              'Sign in to see your reports.',
              'Login make you see your reports.'
            )}
          </p>
          <div className='mt-4 flex flex-wrap gap-2'>
            <Button asChild>
              <Link to='/sign-in'>{t('Sign in', 'Login')}</Link>
            </Button>
            <Button asChild variant='outline'>
              <Link to='/report'>
                <Megaphone />
                {t('Report a problem', 'Report wahala')}
              </Link>
            </Button>
          </div>
        </section>
      )}
      <WithdrawReport />
    </div>
  )
}
