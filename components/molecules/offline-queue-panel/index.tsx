import type { QueuedAction } from '../../../shared/transaction-queue/types'
import styles from './style.module.css'

export interface OfflineQueuePanelProps {
  isOnline: boolean
  actions: ReadonlyArray<QueuedAction>
  onRetry: (id: string) => void
  onDiscard: (id: string) => void
  /** Optional per-action-kind label override; defaults to the raw `kind` string. */
  describeAction?: (action: QueuedAction) => string
}

const STATUS_LABEL: Record<QueuedAction['status'], string> = {
  pending: 'Queued — offline',
  replaying: 'Syncing…',
  failed: 'Failed to sync',
}

function defaultDescribeAction(action: QueuedAction): string {
  return action.kind.replace(/_/g, ' ')
}

/**
 * Shows the app's connectivity state and any actions waiting in the
 * offline transaction queue (see shared/transaction-queue), so queuing an
 * action never happens silently. Renders just the connectivity pill when
 * the queue is empty and the app is online — there's nothing else to say.
 */
export function OfflineQueuePanel({
  isOnline,
  actions,
  onRetry,
  onDiscard,
  describeAction = defaultDescribeAction,
}: OfflineQueuePanelProps) {
  const showList = actions.length > 0

  return (
    <div className={styles.wrapper} data-testid="offline-queue-panel">
      <div className={styles.header}>
        <span
          className={`${styles.pill} ${isOnline ? styles.online : styles.offline}`}
          data-testid="connectivity-pill"
        >
          <span className={styles.dot} aria-hidden="true" />
          {isOnline ? 'Online' : 'Offline'}
        </span>
        {showList && (
          <span className={styles.count} data-testid="offline-queue-count">
            {actions.length} queued
          </span>
        )}
      </div>

      {showList && (
        <ul className={styles.list} role="list">
          {actions.map((action) => (
            <li key={action.id} className={styles.item} data-testid={`offline-queue-item-${action.id}`}>
              <div className={styles.itemMain}>
                <span className={styles.itemLabel}>{describeAction(action)}</span>
                <span className={`${styles.statusBadge} ${styles[action.status]}`}>
                  {STATUS_LABEL[action.status]}
                </span>
              </div>
              {action.status === 'failed' && (
                <>
                  {action.lastError && <p className={styles.error}>{action.lastError}</p>}
                  <div className={styles.actions}>
                    <button
                      type="button"
                      className={styles.retryBtn}
                      onClick={() => onRetry(action.id)}
                      data-testid={`offline-queue-retry-${action.id}`}
                    >
                      Retry
                    </button>
                    <button
                      type="button"
                      className={styles.discardBtn}
                      onClick={() => onDiscard(action.id)}
                      data-testid={`offline-queue-discard-${action.id}`}
                    >
                      Discard
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
