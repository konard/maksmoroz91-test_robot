import type { Token, Pool, TriangleRoute, SwapStep, ArbitrageFinderOptions, ArbitrageSearchResult } from '../types/index.js'
import { PoolDiscovery } from '../dex/poolDiscovery.js'
import { Quoter } from '../dex/quoter.js'
import { GAS_ESTIMATES } from '../config/dex.js'

/**
 * Default options for arbitrage finding
 */
const DEFAULT_OPTIONS: Required<ArbitrageFinderOptions> = {
    minProfitPercent: 0.1, // 0.1% minimum profit
    maxSlippage: 0.5, // 0.5% max slippage
    simulationAmount: 1000000000000000000n, // 1 token (in wei for 18 decimals)
    includeGasCost: true,
    gasPriceWei: 100000000n, // 0.1 gwei (Arbitrum is cheap)
    verbose: false,
}

/**
 * Triangle arbitrage route finder
 * Finds profitable A -> B -> C -> A routes across Arbitrum DEXes
 */
export class TriangleFinder {
    private poolDiscovery: PoolDiscovery
    private quoter: Quoter
    private options: Required<ArbitrageFinderOptions>
    private pools: Pool[] = []

    constructor(rpcUrl?: string, options: ArbitrageFinderOptions = {}) {
        this.options = { ...DEFAULT_OPTIONS, ...options }
        this.poolDiscovery = new PoolDiscovery(rpcUrl, this.options.verbose)
        this.quoter = new Quoter(this.poolDiscovery.getClient(), this.options.verbose)
    }

    private log(message: string) {
        if (this.options.verbose) {
            console.log(`[TriangleFinder] ${message}`)
        }
    }

    /**
     * Initialize by discovering all pools for given tokens
     */
    async initialize(tokens: Token[]): Promise<void> {
        this.log('Discovering pools...')
        this.pools = await this.poolDiscovery.discoverAllPools(tokens)
        this.log(`Initialized with ${this.pools.length} pools`)
    }

    /**
     * Get discovered pools (for external inspection)
     */
    getPools(): Pool[] {
        return this.pools
    }

    /**
     * Find pools that connect two tokens
     */
    private findPoolsForPair(tokenA: Token, tokenB: Token): Pool[] {
        return this.pools.filter(pool => {
            const hasTokenA = pool.token0.address.toLowerCase() === tokenA.address.toLowerCase() ||
                             pool.token1.address.toLowerCase() === tokenA.address.toLowerCase()
            const hasTokenB = pool.token0.address.toLowerCase() === tokenB.address.toLowerCase() ||
                             pool.token1.address.toLowerCase() === tokenB.address.toLowerCase()
            return hasTokenA && hasTokenB
        })
    }

    /**
     * Calculate output for a swap
     */
    private calculateSwapOutput(pool: Pool, tokenIn: Token, amountIn: bigint): bigint {
        return this.quoter.calculateOutputAmount(pool, tokenIn, amountIn)
    }

    /**
     * Calculate a single triangle route
     */
    private calculateTriangleRoute(
        tokenA: Token,
        tokenB: Token,
        tokenC: Token,
        poolAB: Pool,
        poolBC: Pool,
        poolCA: Pool,
        amountIn: bigint
    ): TriangleRoute | null {
        // Step 1: A -> B
        const amountB = this.calculateSwapOutput(poolAB, tokenA, amountIn)
        if (amountB <= 0n) return null

        // Step 2: B -> C
        const amountC = this.calculateSwapOutput(poolBC, tokenB, amountB)
        if (amountC <= 0n) return null

        // Step 3: C -> A
        const amountOut = this.calculateSwapOutput(poolCA, tokenC, amountC)
        if (amountOut <= 0n) return null

        // Calculate profit
        const profit = amountOut - amountIn
        const profitPercent = Number(profit * 10000n / amountIn) / 100 // Percentage with 2 decimal places

        // Calculate gas cost
        const estimatedGasCost = this.options.includeGasCost
            ? GAS_ESTIMATES.triangleArbitrage * this.options.gasPriceWei
            : 0n

        // Net profit after gas
        const netProfit = profit - estimatedGasCost

        const route: TriangleRoute = {
            steps: [
                {
                    pool: poolAB,
                    tokenIn: tokenA,
                    tokenOut: tokenB,
                    amountIn,
                    amountOut: amountB,
                },
                {
                    pool: poolBC,
                    tokenIn: tokenB,
                    tokenOut: tokenC,
                    amountIn: amountB,
                    amountOut: amountC,
                },
                {
                    pool: poolCA,
                    tokenIn: tokenC,
                    tokenOut: tokenA,
                    amountIn: amountC,
                    amountOut: amountOut,
                },
            ],
            tokenStart: tokenA,
            amountIn,
            amountOut,
            profit,
            profitPercent,
            estimatedGasCost,
            netProfit,
        }

        return route
    }

    /**
     * Generate all possible triangle routes for given tokens
     */
    private generateTriangleCombinations(tokens: Token[]): [Token, Token, Token][] {
        const triangles: [Token, Token, Token][] = []

        // Generate all permutations of 3 tokens (order matters for arbitrage direction)
        for (let i = 0; i < tokens.length; i++) {
            for (let j = 0; j < tokens.length; j++) {
                if (j === i) continue
                for (let k = 0; k < tokens.length; k++) {
                    if (k === i || k === j) continue
                    triangles.push([tokens[i], tokens[j], tokens[k]])
                }
            }
        }

        return triangles
    }

    /**
     * Find all profitable triangle arbitrage routes
     */
    async findArbitrage(tokens: Token[], amountIn?: bigint): Promise<ArbitrageSearchResult> {
        const startTime = Date.now()
        const routes: TriangleRoute[] = []
        const simulationAmount = amountIn || this.options.simulationAmount

        // Initialize pools if not already done
        if (this.pools.length === 0) {
            await this.initialize(tokens)
        }

        this.log('Searching for triangle arbitrage opportunities...')

        // Generate all triangle combinations
        const triangles = this.generateTriangleCombinations(tokens)
        this.log(`Checking ${triangles.length} triangle combinations`)

        for (const [tokenA, tokenB, tokenC] of triangles) {
            // Adjust simulation amount for token decimals
            const adjustedAmount = this.adjustAmountForDecimals(simulationAmount, tokenA.decimals)

            // Find all pools for each leg
            const poolsAB = this.findPoolsForPair(tokenA, tokenB)
            const poolsBC = this.findPoolsForPair(tokenB, tokenC)
            const poolsCA = this.findPoolsForPair(tokenC, tokenA)

            // Skip if any leg has no pools
            if (poolsAB.length === 0 || poolsBC.length === 0 || poolsCA.length === 0) {
                continue
            }

            // Try all combinations of pools for this triangle
            for (const poolAB of poolsAB) {
                for (const poolBC of poolsBC) {
                    for (const poolCA of poolsCA) {
                        const route = this.calculateTriangleRoute(
                            tokenA, tokenB, tokenC,
                            poolAB, poolBC, poolCA,
                            adjustedAmount
                        )

                        if (route && route.profitPercent >= this.options.minProfitPercent) {
                            routes.push(route)
                            this.log(
                                `Found profitable route: ${tokenA.symbol} -> ${tokenB.symbol} -> ${tokenC.symbol} -> ${tokenA.symbol} ` +
                                `(${route.profitPercent.toFixed(4)}%)`
                            )
                        }
                    }
                }
            }
        }

        // Sort routes by profit percentage (descending)
        routes.sort((a, b) => b.profitPercent - a.profitPercent)

        const executionTimeMs = Date.now() - startTime

        return {
            routes,
            timestamp: Date.now(),
            tokensScanned: tokens.map(t => t.symbol),
            poolsScanned: this.pools.length,
            executionTimeMs,
        }
    }

    /**
     * Adjust amount based on token decimals
     */
    private adjustAmountForDecimals(amount: bigint, decimals: number): bigint {
        const defaultDecimals = 18
        if (decimals === defaultDecimals) {
            return amount
        } else if (decimals < defaultDecimals) {
            return amount / (10n ** BigInt(defaultDecimals - decimals))
        } else {
            return amount * (10n ** BigInt(decimals - defaultDecimals))
        }
    }

    /**
     * Format route for display
     */
    static formatRoute(route: TriangleRoute): string {
        const [step1, step2, step3] = route.steps
        const formatAmount = (amount: bigint, decimals: number): string => {
            const divisor = 10n ** BigInt(decimals)
            const intPart = amount / divisor
            const fracPart = amount % divisor
            return `${intPart}.${fracPart.toString().padStart(decimals, '0').slice(0, 6)}`
        }

        return `
Triangle Route: ${step1.tokenIn.symbol} -> ${step1.tokenOut.symbol} -> ${step2.tokenOut.symbol} -> ${step3.tokenOut.symbol}
──────────────────────────────────────────────────────────────
Step 1: ${formatAmount(step1.amountIn, step1.tokenIn.decimals)} ${step1.tokenIn.symbol} -> ${formatAmount(step1.amountOut, step1.tokenOut.decimals)} ${step1.tokenOut.symbol}
        Pool: ${step1.pool.address} (${step1.pool.dex}, fee: ${step1.pool.fee / 10000}%)

Step 2: ${formatAmount(step2.amountIn, step2.tokenIn.decimals)} ${step2.tokenIn.symbol} -> ${formatAmount(step2.amountOut, step2.tokenOut.decimals)} ${step2.tokenOut.symbol}
        Pool: ${step2.pool.address} (${step2.pool.dex}, fee: ${step2.pool.fee / 10000}%)

Step 3: ${formatAmount(step3.amountIn, step3.tokenIn.decimals)} ${step3.tokenIn.symbol} -> ${formatAmount(step3.amountOut, step3.tokenOut.decimals)} ${step3.tokenOut.symbol}
        Pool: ${step3.pool.address} (${step3.pool.dex}, fee: ${step3.pool.fee / 10000}%)

Summary:
  Input:  ${formatAmount(route.amountIn, route.tokenStart.decimals)} ${route.tokenStart.symbol}
  Output: ${formatAmount(route.amountOut, route.tokenStart.decimals)} ${route.tokenStart.symbol}
  Profit: ${formatAmount(route.profit, route.tokenStart.decimals)} ${route.tokenStart.symbol} (${route.profitPercent.toFixed(4)}%)
  Gas:    ${route.estimatedGasCost} wei
  Net:    ${formatAmount(route.netProfit, route.tokenStart.decimals)} ${route.tokenStart.symbol}
`.trim()
    }
}
