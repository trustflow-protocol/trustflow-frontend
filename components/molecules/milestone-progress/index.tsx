import type { MilestoneStatus } from '../../../shared/contracts-gen/escrow'
import styles from './style.module.css'

// ── Types ──────────────────────────────────────────────────────

export interface MilestoneProgressItem {
  /** Milestone index (0-based). */
  index: number
  /** Display label, e.g. "Design mockups". */
  label: string
  /** Amount in human-readable units (e.g. XLM or USDC). */
  amount: string
  /** Token symbol for display. */
  token: string
  /** Current on-chain status of the tranche. */
  status: MilestoneStatus
}

export interface MilestoneProgressProps {
  /** Ordered list of milestones for this gig's escrow. */
  milestones: MilestoneProgressItem[]
  /** Optional heading shown above the timeline. */
  title?: string
  /** Optional extra CSS class names. */
  className?: string
}

type NodeState = 'locked' | 'funded' | 'released' | 'disputed' | 'refunded'

// ── Helpers ────────────────────────────────────────────────────

function toNodeState(status: MilestoneStatus): NodeState {
  switch (status) {
    case 'Released':
    case 'Completed':
      return 'released'
    case 'Funded':
      return 'funded'
    case 'Disputed':
      return 'disputed'
    case 'Refunded':
      return 'refunded'
    default:
      return 'locked'
  }
}

/** A tranche counts as "paid out" for the purposes of filling the connector line. */
function isResolved(state: NodeState): boolean {
  return state === 'released' || state === 'refunded'
}

const STATE_LABEL: Record<NodeState, string> = {
  locked: 'Locked',
  funded: 'Locked · funded in escrow',
  released: 'Released',
  disputed: 'Locked · disputed',
  refunded: 'Refunded',
}

function NodeIcon({ state }: { state: NodeState }) {
  if (state === 'released') {
    return (
      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none">
        <path d="M3 8.5 6.2 11.5 13 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  }
  if (state === 'disputed') {
    return (
      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none">
        <path d="M8 2 1.5 13.5h13L8 2Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M8 6.5v3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="8" cy="11.5" r="0.75" fill="currentColor" />
      </svg>
    )
  }
  if (state === 'refunded') {
    return (
      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none">
        <path d="M5 4.5 2 7.5l3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M2 7.5h7.5A3.5 3.5 0 0 1 13 11v0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    )
  }
  // locked + funded both render a padlock; funded is visually distinguished by color.
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" fill="none">
      <rect x="3" y="7" width="10" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M5 7V5a3 3 0 0 1 6 0v2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

// ── Component ──────────────────────────────────────────────────

/**
 * Read-only visual timeline for an escrow's tranches, showing at a glance
 * which milestones are locked (pending/funded/disputed) versus released
 * (or refunded). Unlike `EscrowMilestoneTracker`, this renders no actions
 * and is meant for compact, informational contexts (gig cards, summaries).
 */
export function MilestoneProgress({ milestones, title = 'Milestone progress', className }: MilestoneProgressProps) {
  if (milestones.length === 0) {
    return (
      <div className={[styles.emptyState, className].filter(Boolean).join(' ')} data-testid="milestone-progress-empty">
        No milestones configured for this escrow.
      </div>
    )
  }

  const releasedCount = milestones.filter((m) => toNodeState(m.status) === 'released').length

  return (
    <div
      className={[styles.wrapper, className].filter(Boolean).join(' ')}
      data-testid="milestone-progress"
      aria-label="Milestone progress"
    >
      <div className={styles.header}>
        <h4 className={styles.title}>{title}</h4>
        <span className={styles.count} data-testid="milestone-progress-count">
          {releasedCount}/{milestones.length} released
        </span>
      </div>

      <ol className={styles.timeline} role="list">
        {milestones.map((milestone, position) => {
          const state = toNodeState(milestone.status)
          const previousResolved = position > 0 ? isResolved(toNodeState(milestones[position - 1].status)) : true
          const lineFilled = previousResolved && position > 0

          return (
            <li
              key={milestone.index}
              className={styles.item}
              data-testid={`milestone-progress-item-${milestone.index}`}
            >
              {position > 0 && (
                <span
                  className={`${styles.line} ${lineFilled ? styles.lineFilled : ''}`}
                  aria-hidden="true"
                />
              )}
              <div
                className={`${styles.node} ${styles[state]}`}
                title={STATE_LABEL[state]}
                aria-label={`${milestone.label}: ${STATE_LABEL[state]}`}
              >
                <NodeIcon state={state} />
              </div>
              <div className={styles.label}>
                <span className={styles.labelText}>{milestone.label}</span>
                <span className={styles.amount}>
                  {milestone.amount} {milestone.token}
                </span>
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
