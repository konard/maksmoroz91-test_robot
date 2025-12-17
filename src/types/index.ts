import type { Address } from 'viem'

/**
 * Token information
 */
export interface Token {
    symbol: string
    address: Address
    decimals: number
}

/**
 * Map of token symbols to token info
 */
export type TokenMap = Record<string, Token>

/**
 * Supported DEX protocols on Arbitrum
 */
export type DexProtocol = 'uniswap_v3' | 'sushiswap_v3' | 'camelot_v3'

/**
 * DEX pool information
 */
export interface Pool {
    address: Address
    dex: DexProtocol
    token0: Token
    token1: Token
    fee: number // Fee in basis points (e.g., 500 = 0.05%)
    liquidity: bigint
    sqrtPriceX96: bigint
    tick: number
}

/**
 * A single swap step in a route
 */
export interface SwapStep {
    pool: Pool
    tokenIn: Token
    tokenOut: Token
    amountIn: bigint
    amountOut: bigint
}

/**
 * Triangle arbitrage route (A -> B -> C -> A)
 */
export interface TriangleRoute {
    steps: [SwapStep, SwapStep, SwapStep]
    tokenStart: Token
    amountIn: bigint
    amountOut: bigint
    profit: bigint
    profitPercent: number
    estimatedGasCost: bigint
    netProfit: bigint
}

/**
 * Options for finding arbitrage routes
 */
export interface ArbitrageFinderOptions {
    /** Minimum profit percentage to consider (e.g., 0.1 for 0.1%) */
    minProfitPercent?: number
    /** Maximum slippage tolerance (e.g., 0.5 for 0.5%) */
    maxSlippage?: number
    /** Amount to use for simulation (in token decimals) */
    simulationAmount?: bigint
    /** Whether to include gas cost in profit calculation */
    includeGasCost?: boolean
    /** Gas price in wei for profit calculation */
    gasPriceWei?: bigint
    /** Enable verbose logging */
    verbose?: boolean
}

/**
 * Result of arbitrage search
 */
export interface ArbitrageSearchResult {
    routes: TriangleRoute[]
    timestamp: number
    tokensScanned: string[]
    poolsScanned: number
    executionTimeMs: number
}

/**
 * DEX factory and router addresses
 */
export interface DexAddresses {
    factory: Address
    router: Address
    quoter: Address
}
