type T = (en: string, pcm: string) => string

/**
 * Turns any failed request into one plain sentence. Never pretends it worked.
 * Only a failed save says "Nothing was saved": use readError for loading.
 */
export const plainError = (err: unknown, t: T) => explain(err, t, true)

/** The same for a page or a list that did not load */
export const readError = (err: unknown, t: T) => explain(err, t, false)

/** The phone has no network, or the server did not answer at all */
export const isOffline = (err: unknown) =>
  !navigator.onLine || err instanceof TypeError

/** The server cannot do it now, whatever the person types */
export function isOutage(err: unknown) {
  const { status } = (err ?? {}) as { status?: number }
  return !status || status === 404 || status >= 500
}

function explain(err: unknown, t: T, saving: boolean): string {
  // The real and the sample-data clients throw different classes with one shape
  const { code, status } = (err ?? {}) as { code?: string; status?: number }
  if (!code || !status) {
    return err instanceof TypeError
      ? saving
        ? t(
            'We cannot reach the PollSentry server. Nothing was saved. Check your internet and try again.',
            'We no fit reach PollSentry server. Nothing save. Check your internet, try again.'
          )
        : t(
            'We cannot reach the PollSentry server. Check your internet and try again.',
            'We no fit reach PollSentry server. Check your internet, try again.'
          )
      : err instanceof Error
        ? err.message
        : t('Something went wrong. Try again.', 'Something no work. Try again.')
  }
  switch (code) {
    case 'INVALID_CREDENTIALS':
      return t(
        'Email or password is not correct.',
        'Email or password no correct.'
      )
    case 'EMAIL_ALREADY_EXISTS':
      return t(
        'This email already has an account. Sign in instead.',
        'This email don get account before. Login instead.'
      )
    case 'INVALID_CODE':
      return t(
        'That code is wrong. Check it and try again.',
        'That code no correct. Check am, try again.'
      )
    case 'CODE_EXPIRED':
      return t(
        'That code is too old. Ask for a new one.',
        'That code don old. Ask for new one.'
      )
    case 'OTP_VERIFY_FAILED':
      return t(
        'We could not check the code now. Try again.',
        'We no fit check the code now. Try again.'
      )
    case 'POLLING_UNIT_NOT_FOUND':
      return t(
        'That polling unit is not in our list. Choose another one.',
        'That polling unit no dey our list. Choose another one.'
      )
    case 'PROFILE_UPDATE_FAILED':
      return t(
        'We could not save this to your account. Try again.',
        'We no fit save this one for your account. Try again.'
      )
    case 'RATE_LIMIT_EXCEEDED':
      return t(
        'Too many tries. Wait one minute, then try again.',
        'You don try too many times. Wait one minute, then try again.'
      )
    case 'UNAUTHORIZED':
      return t('Please sign in again.', 'Abeg login again.')
    case 'SELF_CONFIRMATION_FORBIDDEN':
      return t(
        'You sent this report, so you cannot confirm it. Another observer must.',
        'Na you send this report, so you no fit confirm am. Another observer must do am.'
      )
    case 'SAME_PERSON_FORBIDDEN':
      return t(
        'This report came from your phone or email. Another observer must check it.',
        'This report come from your phone or email. Another observer must check am.'
      )
    case 'PERSON_CHECK_FAILED':
      return t(
        'We could not check who sent this report. Nothing was saved. Try again.',
        'We no fit check who send this report. Nothing save. Try again.'
      )
    case 'ROLE_NOT_ALLOWED':
      return t(
        'Your account cannot do this. Only an observer the team approved can.',
        'Your account no fit do this one. Na only observer wey team approve.'
      )
    case 'VALIDATION_ERROR':
      return t(
        'Something you typed is not correct. Check it and try again.',
        'Something wey you type no correct. Check am, try again.'
      )
  }
  if (status >= 500) {
    return saving
      ? t(
          'The PollSentry server has a problem. Nothing was saved. Try again later.',
          'PollSentry server get problem. Nothing save. Try again later.'
        )
      : t(
          'The PollSentry server has a problem. Try again later.',
          'PollSentry server get problem. Try again later.'
        )
  }
  return (err as Error).message
}
