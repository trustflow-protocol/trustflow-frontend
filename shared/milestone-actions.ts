/**
 * Demo execution of a dashboard milestone state transition (fund / release /
 * dispute / refund), split into two steps so it can be driven either
 * directly (while online) or through the offline transaction queue:
 *
 *  1. `beginMilestoneAction` — applies the optimistic UI update immediately,
 *     synchronously, regardless of connectivity. The user sees the
 *     transition right away even if the actual settlement is queued for
 *     later.
 *  2. `settleMilestoneAction` — simulates the on-chain confirmation (with a
 *     random failure, matching the project's existing optimistic-UI demo)
 *     and resolves/rejects accordingly. This is the half that's registered
 *     as the transaction queue's `milestone_action` replay handler, so a
 *     queued action settles exactly the same way once replayed as it would
 *     have online.
 *
 * There's no real on-chain fund/release/dispute/refund call wired up yet
 * (the generated `createEscrowContract()` client in
 * shared/contracts-gen/escrow.ts never signs with the connected wallet —
 * see docs/OFFLINE_PWA.md), so this intentionally stays a simulation rather
 * than pretending to be a real, signed Soroban transaction.
 */
import { applyOptimisticUpdate, confirmUpdate, rollbackUpdate } from './optimistic/escrow-state'
import type { MilestoneKey } from './optimistic/types'
import type { MilestoneStatus } from './contracts-gen/escrow'

export interface MilestoneActionPayload {
  gigId: string
  milestoneIndex: number
  fromStatus: MilestoneStatus
  toStatus: MilestoneStatus
}

function toKey(payload: MilestoneActionPayload): MilestoneKey {
  return { gigId: payload.gigId, milestoneIndex: payload.milestoneIndex }
}

/** Applies the optimistic transition immediately. Throws on an invalid transition. */
export function beginMilestoneAction(payload: MilestoneActionPayload): void {
  applyOptimisticUpdate(toKey(payload), payload.fromStatus, payload.toStatus)
}

/**
 * Simulates the on-chain settlement for an already-optimistic milestone
 * transition. Resolves on success (confirming the optimistic update) or
 * rejects on simulated failure (rolling it back) — safe to use directly as
 * a `QueueHandler`.
 */
export function settleMilestoneAction(payload: MilestoneActionPayload): Promise<void> {
  const key = toKey(payload)

  return new Promise((resolve, reject) => {
    setTimeout(() => {
      const shouldFail = Math.random() < 0.2
      if (shouldFail) {
        const reason = 'Simulated ledger failure: transaction rejected by network'
        rollbackUpdate(key, reason)
        reject(new Error(reason))
      } else {
        confirmUpdate(key)
        resolve()
      }
    }, 2000)
  })
}
