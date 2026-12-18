import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { page, userEvent } from 'vitest/browser'
import { LanguageProvider } from '@/context/language-provider'
import { EmailCodeStep } from '@/components/email-code-step'

const setup = async (
  onVerify: (code: string) => Promise<unknown>,
  props: Partial<React.ComponentProps<typeof EmailCodeStep>> = {}
) => {
  const onDone = vi.fn()
  await render(
    <LanguageProvider>
      <EmailCodeStep
        email='you@example.com'
        onVerify={onVerify}
        onResend={() => Promise.resolve()}
        onChangeEmail={() => undefined}
        onDone={onDone}
        {...props}
      />
    </LanguageProvider>
  )
  return onDone
}

describe('email code', () => {
  it('goes on only after the server says yes', async () => {
    const onVerify = vi.fn(() => Promise.resolve())
    const onDone = await setup(onVerify)
    await page.getByRole('textbox').click()
    await userEvent.keyboard('12345')
    expect(onVerify).not.toHaveBeenCalled()
    await userEvent.keyboard('6')
    expect(onVerify).toHaveBeenCalledWith('123456')
    await expect.element(page.getByTestId('code-done')).toBeVisible()
    // The tick is drawn first, then the next question comes by itself
    expect(onDone).not.toHaveBeenCalled()
    await vi.waitFor(() => expect(onDone).toHaveBeenCalledOnce(), 3000)
  })

  it('says in words that a code is wrong, and stays on the page', async () => {
    await setup(() => Promise.reject({ code: 'INVALID_CODE', status: 400 }))
    await page.getByRole('textbox').click()
    await userEvent.keyboard('000000')
    await expect.element(page.getByRole('alert')).toBeVisible()
    expect(page.getByTestId('code-done').query()).toBeNull()
  })
  it('offers to go on only when the server could not send the email', async () => {
    const onLater = vi.fn()
    await setup(() => Promise.resolve(), {
      notSent: { code: 'OTP_SEND_FAILED', status: 502 },
      onLater,
    })
    expect(page.getByRole('textbox').query()).toBeNull()
    await page.getByTestId('code-later').click()
    expect(onLater).toHaveBeenCalledOnce()
  })

  it('does not offer it after too many tries', async () => {
    await setup(() => Promise.resolve(), {
      notSent: { code: 'RATE_LIMIT_EXCEEDED', status: 429 },
      onLater: vi.fn(),
    })
    await expect.element(page.getByTestId('code-unsent')).toBeVisible()
    expect(page.getByTestId('code-later').query()).toBeNull()
  })
})
