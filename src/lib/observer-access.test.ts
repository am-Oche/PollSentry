import { afterEach, describe, expect, it, vi } from 'vitest'
import { confirmReport, login, rejectReport, signup } from '@/lib/api'
import { getDeviceId } from '@/lib/device-id'
import { plainError } from '@/lib/plain-error'

const en = (text: string) => text
const reply = (status: number, body: unknown) =>
  vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async () => Response.json(body, { status }))

describe('one person, one voice', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('keeps one random phone id', () => {
    const id = getDeviceId()
    expect(id).toMatch(/^[0-9a-f]{32}$/)
    expect(getDeviceId()).toBe(id)
  })

  it('sends the phone id when signing up, signing in and checking reports', async () => {
    const fetched = reply(200, {})
    await signup({ email: 'a@b.ng', password: 'GoodPass123', role: 'observer' })
    await login({ email: 'a@b.ng', password: 'GoodPass123' })
    await confirmReport('r1', {}, 'token')
    await rejectReport('r1', { reason: 'No' }, 'token')
    expect(fetched).toHaveBeenCalledTimes(4)
    for (const [, init] of fetched.mock.calls) {
      const headers = init?.headers as Record<string, string>
      expect(headers['X-Device-Id']).toBe(getDeviceId())
    }
  })

  it('says in plain words why a second account is refused', async () => {
    reply(403, { code: 'SAME_PERSON_FORBIDDEN', message: 'raw server text' })
    const err = await confirmReport('r1', {}, 'token').catch((e) => e)
    expect(plainError(err, en)).toContain('Another observer must check it')
  })
})

describe('backend down', () => {
  afterEach(() => vi.restoreAllMocks())

  it('never reports a sign up as done', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('offline'))
    const call = signup({ email: 'a@b.ng', password: 'GoodPass123' })
    const err = await call.catch((e) => e)
    expect(err).toBeInstanceOf(TypeError)
    expect(plainError(err, en)).toContain('Nothing was saved')
  })
})
