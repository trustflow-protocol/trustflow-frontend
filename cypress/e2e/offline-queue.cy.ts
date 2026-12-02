function setOnline(win: Cypress.AUTWindow, value: boolean) {
  Object.defineProperty(win.navigator, 'onLine', { value, configurable: true })
  win.dispatchEvent(new Event(value ? 'online' : 'offline'))
}

describe('Offline transaction queue', () => {
  it('declares a web app manifest for PWA installability', () => {
    cy.visit('/')
    cy.document().its('head').find('link[rel="manifest"]').should('have.attr', 'href', '/manifest.webmanifest')
    cy.request('/manifest.webmanifest').its('body').should('include', { name: 'TrustFlow' })
  })

  it('shows "Online" with nothing queued by default', () => {
    cy.visit('/dashboard')
    cy.get('[data-testid="connectivity-pill"]').should('contain.text', 'Online')
    cy.get('[data-testid="offline-queue-count"]').should('not.exist')
  })

  it('queues a milestone action while offline and shows it in the queue panel', () => {
    cy.visit('/dashboard')

    cy.window().then((win) => setOnline(win, false))
    cy.get('[data-testid="connectivity-pill"]').should('contain.text', 'Offline')

    // "Smart Contract Audit" (milestone index 2) starts Pending, so Fund is available.
    cy.get('[data-testid="fund-milestone-2"]').click()

    cy.get('[data-testid="offline-queue-count"]').should('contain.text', '1 queued')
    cy.contains('[data-testid^="offline-queue-item-"]', 'Funded').should('be.visible')

    // The optimistic UI update still applies immediately even though the
    // actual settlement is queued for when the app reconnects.
    cy.get('[data-testid="milestone-2"]').should('contain.text', 'Funded')
  })
})
