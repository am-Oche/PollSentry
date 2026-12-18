import { useState } from 'react'
import { useLanguage } from '@/context/language-provider'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  AccountForm,
  ConfirmEmail,
  SignInForm,
  type OpenedAccount,
} from '@/components/auth-forms'

interface AuthDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Sign in without leaving the report you are filling */
export function AuthDialog({ open, onOpenChange }: AuthDialogProps) {
  const { t } = useLanguage()
  const [account, setAccount] = useState<OpenedAccount>()
  const close = () => onOpenChange(false)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-h-[92svh] overflow-y-auto sm:max-w-md'>
        <DialogHeader>
          <DialogTitle>
            {t('Sign in to send your report', 'Login to send your report')}
          </DialogTitle>
          <DialogDescription>
            {t(
              'What you wrote is still here.',
              'Everything wey you write still dey here.'
            )}
          </DialogDescription>
        </DialogHeader>
        <Tabs defaultValue='login'>
          <TabsList className='grid w-full grid-cols-2'>
            <TabsTrigger value='login'>{t('Sign in', 'Login')}</TabsTrigger>
            <TabsTrigger value='signup'>
              {t('Create account', 'Open account')}
            </TabsTrigger>
          </TabsList>
          <TabsContent value='login' className='pt-3'>
            <SignInForm onDone={close} />
          </TabsContent>
          <TabsContent value='signup' className='pt-3'>
            {/* Short, because a report is waiting: the polling unit is in it already */}
            {account ? (
              <ConfirmEmail
                account={account}
                onDone={close}
                onChangeEmail={() => setAccount(undefined)}
              />
            ) : (
              <AccountForm role='voter' onOpened={setAccount} />
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
