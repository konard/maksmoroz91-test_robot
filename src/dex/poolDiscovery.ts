import {
    createPublicClient,
    http,
    type PublicClient,
    type Address,
    zeroAddress,
} from 'viem'
import { arbitrum } from 'viem/chains'
import type { Token, Pool, DexProtocol } from '../types/index.js'
import { DEX_ADDRESSES, FEE_TIERS, ARBITRUM_CONFIG } from '../config/dex.js'
import {
    UNISWAP_V3_FACTORY_ABI,
    UNISWAP_V3_POOL_ABI,
    ALGEBRA_FACTORY_ABI,
    ALGEBRA_POOL_ABI,
} from './abis.js'

/**
 * Pool discovery service for finding liquidity pools across DEXes
 */
export class PoolDiscovery {
    private client: PublicClient
    private verbose: boolean

    constructor(rpcUrl?: string, verbose = false) {
        this.client = createPublicClient({
            chain: arbitrum,
            transport: http(rpcUrl || ARBITRUM_CONFIG.rpcUrl),
        })
        this.verbose = verbose
    }

    private log(message: string) {
        if (this.verbose) {
            console.log(`[PoolDiscovery] ${message}`)
        }
    }

    /**
     * Find pool address for a token pair on Uniswap V3 / SushiSwap V3
     */
    async findUniswapV3Pool(
        dex: 'uniswap_v3' | 'sushiswap_v3',
        tokenA: Token,
        tokenB: Token,
        fee: number
    ): Promise<Address | null> {
        try {
            const poolAddress = await this.client.readContract({
                address: DEX_ADDRESSES[dex].factory,
                abi: UNISWAP_V3_FACTORY_ABI,
                functionName: 'getPool',
                args: [tokenA.address, tokenB.address, fee],
            })

            if (poolAddress === zeroAddress) {
                return null
            }

            return poolAddress
        } catch (error) {
            this.log(`Error finding ${dex} pool: ${error}`)
            return null
        }
    }

    /**
     * Find pool address for a token pair on Camelot V3 (Algebra)
     */
    async findAlgebraPool(
        tokenA: Token,
        tokenB: Token
    ): Promise<Address | null> {
        try {
            const poolAddress = await this.client.readContract({
                address: DEX_ADDRESSES.camelot_v3.factory,
                abi: ALGEBRA_FACTORY_ABI,
                functionName: 'poolByPair',
                args: [tokenA.address, tokenB.address],
            })

            if (poolAddress === zeroAddress) {
                return null
            }

            return poolAddress
        } catch (error) {
            this.log(`Error finding Camelot pool: ${error}`)
            return null
        }
    }

    /**
     * Get pool data for Uniswap V3 style pools
     */
    async getUniswapV3PoolData(
        poolAddress: Address,
        dex: 'uniswap_v3' | 'sushiswap_v3',
        token0: Token,
        token1: Token
    ): Promise<Pool | null> {
        try {
            const [liquidityResult, slot0Result, feeResult] = await Promise.all([
                this.client.readContract({
                    address: poolAddress,
                    abi: UNISWAP_V3_POOL_ABI,
                    functionName: 'liquidity',
                }),
                this.client.readContract({
                    address: poolAddress,
                    abi: UNISWAP_V3_POOL_ABI,
                    functionName: 'slot0',
                }),
                this.client.readContract({
                    address: poolAddress,
                    abi: UNISWAP_V3_POOL_ABI,
                    functionName: 'fee',
                }),
            ])

            const liquidity = liquidityResult as bigint
            const slot0 = slot0Result as [bigint, number, number, number, number, number, boolean]
            const fee = feeResult as number

            // Skip pools with zero liquidity
            if (liquidity === 0n) {
                this.log(`Skipping pool ${poolAddress} - zero liquidity`)
                return null
            }

            return {
                address: poolAddress,
                dex,
                token0,
                token1,
                fee,
                liquidity,
                sqrtPriceX96: slot0[0],
                tick: slot0[1],
            }
        } catch (error) {
            this.log(`Error getting pool data for ${poolAddress}: ${error}`)
            return null
        }
    }

    /**
     * Get pool data for Algebra (Camelot) pools
     */
    async getAlgebraPoolData(
        poolAddress: Address,
        token0: Token,
        token1: Token
    ): Promise<Pool | null> {
        try {
            const [liquidityResult, globalStateResult] = await Promise.all([
                this.client.readContract({
                    address: poolAddress,
                    abi: ALGEBRA_POOL_ABI,
                    functionName: 'liquidity',
                }),
                this.client.readContract({
                    address: poolAddress,
                    abi: ALGEBRA_POOL_ABI,
                    functionName: 'globalState',
                }),
            ])

            const liquidity = liquidityResult as bigint
            const globalState = globalStateResult as [bigint, number, number, number, number, number, boolean]

            // Skip pools with zero liquidity
            if (liquidity === 0n) {
                this.log(`Skipping Camelot pool ${poolAddress} - zero liquidity`)
                return null
            }

            return {
                address: poolAddress,
                dex: 'camelot_v3',
                token0,
                token1,
                fee: globalState[2] * 100, // Convert to basis points
                liquidity,
                sqrtPriceX96: globalState[0],
                tick: globalState[1],
            }
        } catch (error) {
            this.log(`Error getting Camelot pool data for ${poolAddress}: ${error}`)
            return null
        }
    }

    /**
     * Discover all pools for a token pair across all DEXes and fee tiers
     */
    async discoverPoolsForPair(tokenA: Token, tokenB: Token): Promise<Pool[]> {
        const pools: Pool[] = []

        // Ensure consistent ordering (lower address first)
        const [token0, token1] = tokenA.address.toLowerCase() < tokenB.address.toLowerCase()
            ? [tokenA, tokenB]
            : [tokenB, tokenA]

        this.log(`Discovering pools for ${token0.symbol}/${token1.symbol}`)

        // Check Uniswap V3 pools across all fee tiers
        for (const fee of FEE_TIERS) {
            const poolAddress = await this.findUniswapV3Pool('uniswap_v3', token0, token1, fee)
            if (poolAddress) {
                const poolData = await this.getUniswapV3PoolData(poolAddress, 'uniswap_v3', token0, token1)
                if (poolData) {
                    pools.push(poolData)
                    this.log(`Found Uniswap V3 pool: ${poolAddress} (fee: ${fee})`)
                }
            }
        }

        // Check SushiSwap V3 pools across all fee tiers
        for (const fee of FEE_TIERS) {
            const poolAddress = await this.findUniswapV3Pool('sushiswap_v3', token0, token1, fee)
            if (poolAddress) {
                const poolData = await this.getUniswapV3PoolData(poolAddress, 'sushiswap_v3', token0, token1)
                if (poolData) {
                    pools.push(poolData)
                    this.log(`Found SushiSwap V3 pool: ${poolAddress} (fee: ${fee})`)
                }
            }
        }

        // Check Camelot V3 pool (dynamic fee, so only one pool per pair)
        const camelotPoolAddress = await this.findAlgebraPool(token0, token1)
        if (camelotPoolAddress) {
            const poolData = await this.getAlgebraPoolData(camelotPoolAddress, token0, token1)
            if (poolData) {
                pools.push(poolData)
                this.log(`Found Camelot V3 pool: ${camelotPoolAddress}`)
            }
        }

        return pools
    }

    /**
     * Discover all pools for a list of tokens
     */
    async discoverAllPools(tokens: Token[]): Promise<Pool[]> {
        const allPools: Pool[] = []
        const pairs: [Token, Token][] = []

        // Generate all unique pairs
        for (let i = 0; i < tokens.length; i++) {
            for (let j = i + 1; j < tokens.length; j++) {
                pairs.push([tokens[i], tokens[j]])
            }
        }

        this.log(`Discovering pools for ${pairs.length} token pairs...`)

        // Discover pools for each pair (could be parallelized with rate limiting)
        for (const [tokenA, tokenB] of pairs) {
            const pools = await this.discoverPoolsForPair(tokenA, tokenB)
            allPools.push(...pools)
        }

        this.log(`Found ${allPools.length} pools total`)

        return allPools
    }

    /**
     * Get the public client for external use
     */
    getClient(): PublicClient {
        return this.client
    }
}
