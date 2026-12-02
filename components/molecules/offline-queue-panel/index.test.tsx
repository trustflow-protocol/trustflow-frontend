import { fireEvent, render, screen } from '@testing-library/react'
import { OfflineQueuePanel } from './index'
import type { QueuedAction } from '../../../shared/transaction-queue/types'

const PENDING: QueuedAction = {
  id: 'a1',
  kind: 'milestone_action',
  payload: {},
  createdAt: 1,
  attempts: 0,
  status: 'pending',
}

const FAILED: QueuedAction = {
  id: 'a2',
  kind: 'create_gig_escrow',
  payload: {},
  createdAt: 2,
  attempts: 1,
  status: 'failed',
  lastError: 'bad sequence number',
}

describe('OfflineQueuePanel', () => {
  it('shows only the connectivity pill when online with nothing queued', () => {
    render(<OfflineQueuePanel isOnline actions={[]} onRetry={jest.fn()} onDiscard={jest.fn()} />)

    expect(screen.getByTestId('connectivity-pill')).toHaveTextContent('Online')
    expect(screen.queryByTestId('offline-queue-count')).not.toBeInTheDocument()
  })

  it('shows the offline pill and queued items when there are pending actions', () => {
    render(<OfflineQueuePanel isOnline={false} actions={[PENDING]} onRetry={jest.fn()} onDiscard={jest.fn()} />)

    expect(screen.getByTestId('connectivity-pill')).toHaveTextContent('Offline')
    expect(screen.getByTestId('offline-queue-count')).toHaveTextContent('1 queued')
    expect(screen.getByTestId(`offline-queue-item-${PENDING.id}`)).toHaveTextContent('Queued — offline')
  })

  it('shows the failure reason and retry/discard actions for failed items', () => {
    const onRetry = jest.fn()
    const onDiscard = jest.fn()
    render(<OfflineQueuePanel isOnline actions={[FAILED]} onRetry={onRetry} onDiscard={onDiscard} />)

    expect(screen.getByText('bad sequence number')).toBeInTheDocument()

    fireEvent.click(screen.getByTestId(`offline-queue-retry-${FAILED.id}`))
    expect(onRetry).toHaveBeenCalledWith(FAILED.id)

    fireEvent.click(screen.getByTestId(`offline-queue-discard-${FAILED.id}`))
    expect(onDiscard).toHaveBeenCalledWith(FAILED.id)
  })

  it('does not show retry/discard actions for pending or replaying items', () => {
    render(<OfflineQueuePanel isOnline={false} actions={[PENDING]} onRetry={jest.fn()} onDiscard={jest.fn()} />)
    expect(screen.queryByTestId(`offline-queue-retry-${PENDING.id}`)).not.toBeInTheDocument()
  })

  it('uses a custom describeAction label when provided', () => {
    render(
      <OfflineQueuePanel
        isOnline={false}
        actions={[PENDING]}
        onRetry={jest.fn()}
        onDiscard={jest.fn()}
        describeAction={() => 'Release milestone 2'}
      />,
    )
    expect(screen.getByText('Release milestone 2')).toBeInTheDocument()
  })
})
