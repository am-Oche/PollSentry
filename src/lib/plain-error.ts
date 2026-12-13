type T = (en: string, pcm: string) => string

/** Turns any failed request into one plain sentence. Never pretends it worked. */
export function plainError(err: unknown, t: T): string {
  // The real and the sample-data clients throw different classes with one shape
  const { code, status } = (err ?? {}) as { code?: string; status?: number }
  if (!code || !status) {
    return err instanceof TypeError
      ? t(
          'We cannot reach the PollSentry server. Nothing was saved. Check your internet and try again.',
          'We no fit reach PollSentry server. Nothing save. Check your internet, try again.'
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
    return t(
      'The PollSentry server has a problem. Nothing was saved. Try again later.',
      'PollSentry server get problem. Nothing save. Try again later.'
    )
  }
  return (err as Error).message
}
