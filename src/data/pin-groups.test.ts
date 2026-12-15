import { groupPins, isCluster } from '@/data/pin-groups'
import { describe, expect, it } from 'vitest'

const pin = (id: string, x: number, priority = 0) => ({ id, x, y: 0, priority })
const ids = (groups: { id: string }[][]) =>
  groups.map((group) => group.map(({ id }) => id))

describe('map pin groups', () => {
  it('joins pins that touch and leaves the far one alone', () => {
    const groups = groupPins([pin('a', 0), pin('b', 20), pin('c', 200)], 36)
    expect(ids(groups)).toEqual([['a', 'b'], ['c']])
    expect(groups.map(isCluster)).toEqual([true, false])
  })

  it('puts the most urgent pin first, so the group takes its colour', () => {
    const [group] = groupPins([pin('low', 0, 1), pin('high', 9, 5)], 36)
    expect(group[0].id).toBe('high')
  })

  it('never hides the chosen pin in a group', () => {
    const groups = groupPins([pin('a', 0), pin('b', 20)], 36, 'b')
    expect(ids(groups)).toEqual([['a'], ['b']])
  })

  it('keeps two pins at one polling unit together, but not as a cluster', () => {
    const groups = groupPins([pin('a', 5), pin('b', 5)], 36)
    expect(ids(groups)).toEqual([['a', 'b']])
    expect(isCluster(groups[0])).toBe(false)
  })
})
