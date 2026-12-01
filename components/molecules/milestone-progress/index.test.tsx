import { render, screen } from '@testing-library/react'
import { MilestoneProgress } from './index'
import type { MilestoneProgressItem } from './index'

const MILESTONES: MilestoneProgressItem[] = [
  { index: 0, label: 'Design mockups', amount: '500', token: 'USDC', status: 'Released' },
  { index: 1, label: 'Frontend implementation', amount: '1200', token: 'USDC', status: 'Funded' },
  { index: 2, label: 'Smart contract audit', amount: '800', token: 'USDC', status: 'Disputed' },
  { index: 3, label: 'Deployment & QA', amount: '500', token: 'USDC', status: 'Pending' },
]

describe('MilestoneProgress', () => {
  it('renders the empty state when there are no milestones', () => {
    render(<MilestoneProgress milestones={[]} />)
    expect(screen.getByTestId('milestone-progress-empty')).toBeInTheDocument()
  })

  it('renders one timeline item per milestone', () => {
    render(<MilestoneProgress milestones={MILESTONES} />)
    for (const milestone of MILESTONES) {
      expect(screen.getByTestId(`milestone-progress-item-${milestone.index}`)).toBeInTheDocument()
      expect(screen.getByText(milestone.label)).toBeInTheDocument()
    }
  })

  it('counts only Released/Completed tranches as released', () => {
    render(<MilestoneProgress milestones={MILESTONES} />)
    expect(screen.getByTestId('milestone-progress-count')).toHaveTextContent('1/4 released')
  })

  it('labels each node with its locked/released state', () => {
    render(<MilestoneProgress milestones={MILESTONES} />)
    expect(screen.getByLabelText('Design mockups: Released')).toBeInTheDocument()
    expect(screen.getByLabelText('Frontend implementation: Locked · funded in escrow')).toBeInTheDocument()
    expect(screen.getByLabelText('Smart contract audit: Locked · disputed')).toBeInTheDocument()
    expect(screen.getByLabelText('Deployment & QA: Locked')).toBeInTheDocument()
  })

  it('treats Completed the same as Released for the summary count', () => {
    const milestones: MilestoneProgressItem[] = [
      { index: 0, label: 'A', amount: '100', token: 'USDC', status: 'Completed' },
      { index: 1, label: 'B', amount: '100', token: 'USDC', status: 'Refunded' },
    ]
    render(<MilestoneProgress milestones={milestones} />)
    expect(screen.getByTestId('milestone-progress-count')).toHaveTextContent('1/2 released')
    expect(screen.getByLabelText('B: Refunded')).toBeInTheDocument()
  })
})
