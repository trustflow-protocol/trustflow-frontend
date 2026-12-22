/**
 * TrustFlow contract config.
 *
 * Replace the contract IDs with your deployed Soroban contract details.
 * These values are read from environment variables at build time.
 *
 * Inputs (read from `process.env`):
 * - `NEXT_PUBLIC_CONTRACT_ID` (default: `''`)
 * - `NEXT_PUBLIC_RPC_URL` (default: `'https://soroban-testnet.stellar.org'`)
 * - `NEXT_PUBLIC_NETWORK_PASSPHRASE` (default: `'Test SDF Network ; September 2015'`)
 * - `NEXT_PUBLIC_STELLAR_NETWORK` (default: `'TESTNET'`)
 * - `NEXT_PUBLIC_SOROBAN_RPC_URL` (fallback: `RPC_URL`)
 * - `NEXT_PUBLIC_ESCROW_CONTRACT_ID` (fallback: `CONTRACT_ID`)
 * - `NEXT_PUBLIC_DISPUTE_CONTRACT_ID` (default: `''`)
 *
 * Outputs (exported constants):
 * - `CONTRACT_ID`, `RPC_URL`, `NETWORK_PASSPHRASE`, `STELLAR_NETWORK`,
 *   `SOROBAN_RPC_URL`, `ESCROW_CONTRACT_ID`, `DISPUTE_CONTRACT_ID`
 *
 * Errors:
 * - None. Missing env vars fall back to the defaults above without throwing.
 *
 * Env var names follow the convention documented in README.md
 * (NEXT_PUBLIC_STELLAR_NETWORK / NEXT_PUBLIC_SOROBAN_RPC_URL / NEXT_PUBLIC_*_CONTRACT_ID).
 * NEXT_PUBLIC_CONTRACT_ID / NEXT_PUBLIC_RPC_URL are kept as fallbacks for back-compat
 * with existing deployments that only set the older generic names.
 */
export const CONTRACT_ID = process.env.NEXT_PUBLIC_CONTRACT_ID ?? ''
export const RPC_URL = process.env.NEXT_PUBLIC_RPC_URL ?? 'https://soroban-testnet.stellar.org'
export const NETWORK_PASSPHRASE =
  process.env.NEXT_PUBLIC_NETWORK_PASSPHRASE ?? 'Test SDF Network ; September 2015'

export const STELLAR_NETWORK = process.env.NEXT_PUBLIC_STELLAR_NETWORK ?? 'TESTNET'

export const SOROBAN_RPC_URL = process.env.NEXT_PUBLIC_SOROBAN_RPC_URL ?? RPC_URL

export const ESCROW_CONTRACT_ID = process.env.NEXT_PUBLIC_ESCROW_CONTRACT_ID ?? CONTRACT_ID

export const DISPUTE_CONTRACT_ID = process.env.NEXT_PUBLIC_DISPUTE_CONTRACT_ID ?? ''
