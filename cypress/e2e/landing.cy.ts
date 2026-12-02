describe('Landing page', () => {
  it('loads and lets the user start the Connect Wallet flow', () => {
    cy.visit('/')

    cy.get('h1').should('contain.text', 'Future of Work')

    cy.get('[data-testid="connect-wallet-button"]')
      .should('be.visible')
      .and('not.be.disabled')
      .click()

    // Clicking kicks off the Freighter permission flow. Without the
    // extension installed there is nothing to respond, so the button stays
    // in its "connecting" state indefinitely rather than resolving — we
    // only assert that the click was wired up, not that a wallet connects.
    cy.get('[data-testid="connect-wallet-button"]')
      .should('be.disabled')
      .and('contain.text', 'Connecting')
  })
})
