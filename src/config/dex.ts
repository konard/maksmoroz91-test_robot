import { getAddress } from 'viem'
import type { DexProtocol, DexAddresses } from '../types/index.js'

/**
 * DEX contract addresses on Arbitrum
 */
export const DEX_ADDRESSES: Record<DexProtocol, DexAddresses> = {
    uniswap_v3: {
        factory: getAddress('0x1F98431c8aD98523631AE4a59f267346ea31F984'),
        router: getAddress('0xE592427A0AEce92De3Edee1F18E0157C05861564'),
        quoter: getAddress('0x61fFE014bA17989E743c5F6cB21bF9697530B21e'), // QuoterV2
    },
    sushiswap_v3: {
        factory: getAddress('0x1af415a1EbA07a4986a52B6f2e7dE7003D82231e'),
        router: getAddress('0x8A21F6768C1f8075791D08546Dadf6daA0bE820c'),
        quoter: getAddress('0x0524E833cCD057e4d7A296e3aaAb9f7675964Ce1'),
    },
    camelot_v3: {
        // Camelot V3 (Algebra-based) addresses on Arbitrum
        factory: getAddress('0x1a3c9B1d2F0529D97f2afC5136Cc23e58f1FD35B'),
        router: getAddress('0x1F721E2E82F6676FCE4eA07A5958cF098D339e18'),
        quoter: getAddress('0x0Fc73040b26E9bC8514fA028D998E73A254Fa76E'),
    },
}

/**
 * Common fee tiers for Uniswap V3 style pools (in basis points * 100)
 * 100 = 0.01%, 500 = 0.05%, 3000 = 0.3%, 10000 = 1%
 */
export const FEE_TIERS = [100, 500, 3000, 10000] as const

/**
 * Arbitrum chain configuration
 */
export const ARBITRUM_CONFIG = {
    chainId: 42161,
    name: 'Arbitrum One',
    rpcUrl: 'https://arb1.arbitrum.io/rpc',
    blockExplorer: 'https://arbiscan.io',
}

/**
 * Gas estimation constants for Arbitrum
 */
export const GAS_ESTIMATES = {
    /** Approximate gas for a single swap */
    singleSwap: 150_000n,
    /** Approximate gas for triangle arbitrage (3 swaps) */
    triangleArbitrage: 450_000n,
    /** Additional gas overhead for contract execution */
    overhead: 50_000n,
}
