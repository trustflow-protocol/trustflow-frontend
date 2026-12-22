import fs from 'fs'
import path from 'path'

const CONTRACT_ENV_KEYS = [
  'NEXT_PUBLIC_CONTRACT_ID',
  'NEXT_PUBLIC_RPC_URL',
  'NEXT_PUBLIC_NETWORK_PASSPHRASE',
  'NEXT_PUBLIC_STELLAR_NETWORK',
  'NEXT_PUBLIC_SOROBAN_RPC_URL',
  'NEXT_PUBLIC_ESCROW_CONTRACT_ID',
  'NEXT_PUBLIC_DISPUTE_CONTRACT_ID',
] as const

const EXPORTED_FIELDS = [
  'CONTRACT_ID',
  'RPC_URL',
  'NETWORK_PASSPHRASE',
  'STELLAR_NETWORK',
  'SOROBAN_RPC_URL',
  'ESCROW_CONTRACT_ID',
  'DISPUTE_CONTRACT_ID',
] as const

describe('shared/contracts', () => {
  const originalEnv = process.env

  beforeEach(() => {
    jest.resetModules()
    process.env = { ...originalEnv }
    for (const key of CONTRACT_ENV_KEYS) {
      delete process.env[key]
    }
  })

  afterAll(() => {
    process.env = originalEnv
  })

  it('documents inputs, outputs, and errors in the top comment of shared/contracts.ts', () => {
    const source = fs.readFileSync(path.join(__dirname, 'contracts.ts'), 'utf8')
    const topCommentMatch = source.match(/^\/\*\*[\s\S]*?\*\//)
    expect(topCommentMatch).not.toBeNull()

    const topComment = topCommentMatch![0]
    expect(topComment).toMatch(/Inputs\b[^:]*:/i)
    expect(topComment).toMatch(/Outputs\b[^:]*:/i)
    expect(topComment).toMatch(/Errors\b[^:]*:/i)

    for (const envKey of CONTRACT_ENV_KEYS) {
      expect(topComment).toContain(envKey)
    }
    for (const field of EXPORTED_FIELDS) {
      expect(topComment).toContain(field)
    }
  })

  it('returns default values without throwing when env vars are unset', () => {
    const contracts = require('./contracts') as typeof import('./contracts')

    expect(contracts.CONTRACT_ID).toBe('')
    expect(contracts.RPC_URL).toBe('https://soroban-testnet.stellar.org')
    expect(contracts.NETWORK_PASSPHRASE).toBe('Test SDF Network ; September 2015')
    expect(contracts.STELLAR_NETWORK).toBe('TESTNET')
    expect(contracts.SOROBAN_RPC_URL).toBe('https://soroban-testnet.stellar.org')
    expect(contracts.ESCROW_CONTRACT_ID).toBe('')
    expect(contracts.DISPUTE_CONTRACT_ID).toBe('')
  })

  it('falls back SOROBAN_RPC_URL to RPC_URL and ESCROW_CONTRACT_ID to CONTRACT_ID', () => {
    process.env.NEXT_PUBLIC_CONTRACT_ID = 'C_LEGACY_ID'
    process.env.NEXT_PUBLIC_RPC_URL = 'https://legacy-rpc.example.com'

    const contracts = require('./contracts') as typeof import('./contracts')

    expect(contracts.CONTRACT_ID).toBe('C_LEGACY_ID')
    expect(contracts.ESCROW_CONTRACT_ID).toBe('C_LEGACY_ID')
    expect(contracts.RPC_URL).toBe('https://legacy-rpc.example.com')
    expect(contracts.SOROBAN_RPC_URL).toBe('https://legacy-rpc.example.com')
  })

  it('reads all NEXT_PUBLIC_* env vars when explicitly provided', () => {
    process.env.NEXT_PUBLIC_CONTRACT_ID = 'C_BASE'
    process.env.NEXT_PUBLIC_RPC_URL = 'https://rpc-base.example.com'
    process.env.NEXT_PUBLIC_NETWORK_PASSPHRASE = 'Public Global Stellar Network ; September 2015'
    process.env.NEXT_PUBLIC_STELLAR_NETWORK = 'MAINNET'
    process.env.NEXT_PUBLIC_SOROBAN_RPC_URL = 'https://soroban-mainnet.example.com'
    process.env.NEXT_PUBLIC_ESCROW_CONTRACT_ID = 'C_ESCROW'
    process.env.NEXT_PUBLIC_DISPUTE_CONTRACT_ID = 'C_DISPUTE'

    const contracts = require('./contracts') as typeof import('./contracts')

    expect(contracts.CONTRACT_ID).toBe('C_BASE')
    expect(contracts.RPC_URL).toBe('https://rpc-base.example.com')
    expect(contracts.NETWORK_PASSPHRASE).toBe('Public Global Stellar Network ; September 2015')
    expect(contracts.STELLAR_NETWORK).toBe('MAINNET')
    expect(contracts.SOROBAN_RPC_URL).toBe('https://soroban-mainnet.example.com')
    expect(contracts.ESCROW_CONTRACT_ID).toBe('C_ESCROW')
    expect(contracts.DISPUTE_CONTRACT_ID).toBe('C_DISPUTE')
  })
})
