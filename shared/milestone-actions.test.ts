import { beginMilestoneAction, settleMilestoneAction } from './milestone-actions'
import { getEffectiveStatus, getOptimisticState, clearAll } from './optimistic/escrow-state'

const KEY = { gigId: 'deadbeef', milestoneIndex: 0 }

describe('milestone-actions', () => {
  let randomSpy: jest.SpyInstance

  beforeEach(() => {
    clearAll()
    jest.useFakeTimers()
    randomSpy = jest.spyOn(Math, 'random')
  })

  afterEach(() => {
    randomSpy.mockRestore()
    jest.useRealTimers()
  })

  it('beginMilestoneAction applies the optimistic transition immediately', () => {
    beginMilestoneAction({ gigId: KEY.gigId, milestoneIndex: 0, fromStatus: 'Funded', toStatus: 'Released' })

    expect(getEffectiveStatus(KEY, 'Funded')).toBe('Released')
    expect(getOptimisticState(KEY)?.isOptimistic).toBe(true)
  })

  it('beginMilestoneAction throws on an invalid transition and applies nothing', () => {
    expect(() =>
      beginMilestoneAction({ gigId: KEY.gigId, milestoneIndex: 0, fromStatus: 'Pending', toStatus: 'Released' }),
    ).toThrow(/Invalid escrow transition/)
    expect(getOptimisticState(KEY)).toBeNull()
  })

  it('settleMilestoneAction confirms the optimistic update on simulated success', async () => {
    randomSpy.mockReturnValue(0.9) // >= 0.2 threshold => success path
    beginMilestoneAction({ gigId: KEY.gigId, milestoneIndex: 0, fromStatus: 'Funded', toStatus: 'Released' })

    const settled = settleMilestoneAction({
      gigId: KEY.gigId,
      milestoneIndex: 0,
      fromStatus: 'Funded',
      toStatus: 'Released',
    })
    jest.advanceTimersByTime(2000)
    await settled

    expect(getEffectiveStatus(KEY, 'Funded')).toBe('Released')
    expect(getOptimisticState(KEY)?.isOptimistic).toBe(false)
  })

  it('settleMilestoneAction rolls back the optimistic update on simulated failure', async () => {
    randomSpy.mockReturnValue(0.01) // < 0.2 threshold => failure path
    beginMilestoneAction({ gigId: KEY.gigId, milestoneIndex: 0, fromStatus: 'Funded', toStatus: 'Released' })

    const settled = settleMilestoneAction({
      gigId: KEY.gigId,
      milestoneIndex: 0,
      fromStatus: 'Funded',
      toStatus: 'Released',
    })
    jest.advanceTimersByTime(2000)

    await expect(settled).rejects.toThrow(/Simulated ledger failure/)
    expect(getEffectiveStatus(KEY, 'Funded')).toBe('Funded')
    expect(getOptimisticState(KEY)).toBeNull()
  })
})
