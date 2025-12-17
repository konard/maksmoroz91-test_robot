import type { PublicClient, Address } from 'viem'
import type { Token, Pool, DexProtocol } from '../types/index.js'
import { DEX_ADDRESSES } from '../config/dex.js'
import { QUOTER_V2_ABI } from './abis.js'

/**
 * Quote result from DEX
 */
export interface QuoteResult {
    amountOut: bigint
    sqrtPriceX96After: bigint
    gasEstimate: bigint
}

/**
 * Service for getting swap quotes from DEXes
 */
export class Quoter {
    private client: PublicClient
    private verbose: boolean

    constructor(client: PublicClient, verbose = false) {
        this.client = client
        this.verbose = verbose
    }

    private log(message: string) {
        if (this.verbose) {
            console.log(`[Quoter] ${message}`)
        }
    }

    /**
     * Get quote for exact input swap on Uniswap V3 style DEX
     */
    async quoteExactInputSingle(
        dex: DexProtocol,
        tokenIn: Token,
        tokenOut: Token,
        amountIn: bigint,
        fee: number
    ): Promise<QuoteResult | null> {
        const quoterAddress = DEX_ADDRESSES[dex].quoter

        try {
            // Use simulate to get the result (quoter functions are non-view)
            const result = await this.client.simulateContract({
                address: quoterAddress,
                abi: QUOTER_V2_ABI,
                functionName: 'quoteExactInputSingle',
                args: [{
                    tokenIn: tokenIn.address,
                    tokenOut: tokenOut.address,
                    amountIn,
                    fee,
                    sqrtPriceLimitX96: 0n, // No price limit
                }],
            })

            const [amountOut, sqrtPriceX96After, , gasEstimate] = result.result as [bigint, bigint, number, bigint]

            this.log(`Quote ${dex}: ${amountIn} ${tokenIn.symbol} -> ${amountOut} ${tokenOut.symbol}`)

            return {
                amountOut,
                sqrtPriceX96After,
                gasEstimate,
            }
        } catch (error) {
            this.log(`Error quoting ${dex}: ${error}`)
            return null
        }
    }

    /**
     * Get quote using pool data (mathematical calculation)
     * This is faster but less accurate than on-chain quotes
     */
    calculateOutputAmount(
        pool: Pool,
        tokenIn: Token,
        amountIn: bigint
    ): bigint {
        const isToken0 = tokenIn.address.toLowerCase() === pool.token0.address.toLowerCase()
        const tokenOut = isToken0 ? pool.token1 : pool.token0

        // sqrtPriceX96 represents sqrt(price) * 2^96
        // price = token1/token0
        const sqrtPriceX96 = pool.sqrtPriceX96
        const Q96 = 2n ** 96n

        // Calculate price ratio
        // price = (sqrtPriceX96 / 2^96)^2 = sqrtPriceX96^2 / 2^192
        const sqrtPriceSquared = sqrtPriceX96 * sqrtPriceX96

        // Apply fee (fee is in hundredths of a basis point, e.g., 3000 = 0.3%)
        const feeMultiplier = 1_000_000n - BigInt(pool.fee)

        let amountOut: bigint

        if (isToken0) {
            // Selling token0 for token1
            // amountOut = amountIn * price * (1 - fee)
            // = amountIn * sqrtPrice^2 / 2^192 * (1 - fee)
            const amountInAfterFee = (amountIn * feeMultiplier) / 1_000_000n
            amountOut = (amountInAfterFee * sqrtPriceSquared) / (Q96 * Q96)

            // Adjust for decimals
            const decimalsDiff = tokenOut.decimals - tokenIn.decimals
            if (decimalsDiff > 0) {
                amountOut = amountOut * (10n ** BigInt(decimalsDiff))
            } else if (decimalsDiff < 0) {
                amountOut = amountOut / (10n ** BigInt(-decimalsDiff))
            }
        } else {
            // Selling token1 for token0
            // amountOut = amountIn / price * (1 - fee)
            // = amountIn * 2^192 / sqrtPrice^2 * (1 - fee)
            const amountInAfterFee = (amountIn * feeMultiplier) / 1_000_000n
            amountOut = (amountInAfterFee * Q96 * Q96) / sqrtPriceSquared

            // Adjust for decimals
            const decimalsDiff = tokenOut.decimals - tokenIn.decimals
            if (decimalsDiff > 0) {
                amountOut = amountOut * (10n ** BigInt(decimalsDiff))
            } else if (decimalsDiff < 0) {
                amountOut = amountOut / (10n ** BigInt(-decimalsDiff))
            }
        }

        return amountOut
    }

    /**
     * Get the best quote across all pools for a token pair
     */
    async getBestQuote(
        pools: Pool[],
        tokenIn: Token,
        tokenOut: Token,
        amountIn: bigint,
        useOnChainQuotes = false
    ): Promise<{ pool: Pool; amountOut: bigint } | null> {
        let bestPool: Pool | null = null
        let bestAmountOut = 0n

        const relevantPools = pools.filter(pool => {
            const hasTokenIn = pool.token0.address.toLowerCase() === tokenIn.address.toLowerCase() ||
                              pool.token1.address.toLowerCase() === tokenIn.address.toLowerCase()
            const hasTokenOut = pool.token0.address.toLowerCase() === tokenOut.address.toLowerCase() ||
                               pool.token1.address.toLowerCase() === tokenOut.address.toLowerCase()
            return hasTokenIn && hasTokenOut
        })

        for (const pool of relevantPools) {
            let amountOut: bigint

            if (useOnChainQuotes) {
                const quote = await this.quoteExactInputSingle(
                    pool.dex,
                    tokenIn,
                    tokenOut,
                    amountIn,
                    pool.fee
                )
                if (!quote) continue
                amountOut = quote.amountOut
            } else {
                amountOut = this.calculateOutputAmount(pool, tokenIn, amountIn)
            }

            if (amountOut > bestAmountOut) {
                bestAmountOut = amountOut
                bestPool = pool
            }
        }

        if (!bestPool) {
            return null
        }

        return {
            pool: bestPool,
            amountOut: bestAmountOut,
        }
    }
}
