import { beforeEach, describe, expect, it } from 'vitest'
import * as mock from '@/mocks/api'

const VOTER_ID = mock.DEMO_VOTER_TOKEN.replace('mock-jwt-', '')
const body: mock.CreateReportRequest = {
  polling_unit_name: 'Wuse II Primary School',
  polling_unit_code: 'FCT/AMAC/01/001',
  latitude: 9.0765,
  longitude: 7.4754,
  what_happened: 'Somebody dey share money for gate.',
  category: 'vote_buying',
  severity: 'high',
  voice: new Uint8Array([1, 2, 3]),
  is_anonymous: true,
}

describe('anonymous report and withdraw (offline demo)', () => {
  beforeEach(() => mock.resetMockStore())

  it('hides the reporter and voice note, and shows the code only once', async () => {
    const created = await mock.createReport(body, mock.DEMO_VOTER_TOKEN)
    const id = created.report.id
    const seen = JSON.stringify([
      created.report,
      await mock.getReportById(id),
      (await mock.getReports()).items.find((r) => r.id === id),
    ])
    expect(seen).not.toContain(VOTER_ID)
    expect(seen).not.toContain(created.withdraw_code)
    expect(seen).not.toContain('voice/')
  })

  it('withdraws before confirmation and hides the report', async () => {
    const { report, withdraw_code } = await mock.createReport(
      body,
      mock.DEMO_VOTER_TOKEN
    )
    await expect(mock.withdrawReport('AAAA')).rejects.toMatchObject({
      code: 'WITHDRAW_CODE_INVALID',
    })
    await mock.withdrawReport(withdraw_code.toLowerCase())
    await expect(mock.getReportById(report.id)).rejects.toMatchObject({
      code: 'REPORT_NOT_FOUND',
    })
    expect((await mock.getMyReportStatus(report.id)).status).toBe('withdrawn')

    mock.resetMockStore()
    await expect(mock.withdrawReport(withdraw_code)).rejects.toMatchObject({
      code: 'WITHDRAW_CODE_INVALID',
    })
  })

  it('refuses to withdraw after a different observer confirmed', async () => {
    const { report, withdraw_code } = await mock.createReport(
      body,
      mock.DEMO_VOTER_TOKEN
    )
    await mock.confirmReport(report.id, undefined, mock.DEMO_OBSERVER_TOKEN)
    await expect(mock.withdrawReport(withdraw_code)).rejects.toMatchObject({
      code: 'WITHDRAW_AFTER_CONFIRM',
    })
  })
})
