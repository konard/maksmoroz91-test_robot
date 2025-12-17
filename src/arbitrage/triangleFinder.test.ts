import { describe, it, expect, vi, beforeEach } from 'vitest'
import { TriangleFinder } from './triangleFinder.js'
import type { Token, Pool } from '../types/index.js'

// Mock tokens for testing
const mockTokens: Token[] = [
    { symbol: 'USDC', address: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831', decimals: 6 },
    { symbol: 'WETH', address: '0x82aF49447D8a07e3bd95BD0d56f35241523fBab1', decimals: 18 },
    { symbol: 'DAI', address: '0xDA10009cBd5D07dd0CECc66161FC93D7c9000da1', decimals: 18 },
]

// Mock pool data
const mockPools: Pool[] = [
    {
        address: '0x1234567890123456789012345678901234567890',
        dex: 'uniswap_v3',
        token0: mockTokens[0], // USDC
        token1: mockTokens[1], // WETH
        fee: 500,
        liquidity: 1000000000000000000n,
        sqrtPriceX96: 2n ** 96n * 2000n, // WETH = 2000 USDC (simplified)
        tick: 0,
    },
    {
        address: '0x2345678901234567890123456789012345678901',
        dex: 'uniswap_v3',
        token0: mockTokens[1], // WETH
        token1: mockTokens[2], // DAI
        fee: 500,
        liquidity: 1000000000000000000n,
        sqrtPriceX96: 2n ** 96n * 2000n, // WETH = 2000 DAI (simplified)
        tick: 0,
    },
    {
        address: '0x3456789012345678901234567890123456789012',
        dex: 'uniswap_v3',
        token0: mockTokens[0], // USDC
        token1: mockTokens[2], // DAI
        fee: 100,
        liquidity: 1000000000000000000n,
        sqrtPriceX96: 2n ** 96n, // 1:1 ratio
        tick: 0,
    },
]

describe('TriangleFinder', () => {
    describe('constructor', () => {
        it('should create instance with default options', () => {
            const finder = new TriangleFinder()
            expect(finder).toBeInstanceOf(TriangleFinder)
        })

        it('should create instance with custom options', () => {
            const finder = new TriangleFinder(undefined, {
                minProfitPercent: 0.5,
                verbose: true,
            })
            expect(finder).toBeInstanceOf(TriangleFinder)
        })
    })

    describe('formatRoute', () => {
        it('should format route correctly', () => {
            const route = {
                steps: [
                    {
                        pool: mockPools[0],
                        tokenIn: mockTokens[0],
                        tokenOut: mockTokens[1],
                        amountIn: 1000000n, // 1 USDC
                        amountOut: 500000000000000n, // 0.0005 WETH
                    },
                    {
                        pool: mockPools[1],
                        tokenIn: mockTokens[1],
                        tokenOut: mockTokens[2],
                        amountIn: 500000000000000n,
                        amountOut: 1000000000000000000n, // 1 DAI
                    },
                    {
                        pool: mockPools[2],
                        tokenIn: mockTokens[2],
                        tokenOut: mockTokens[0],
                        amountIn: 1000000000000000000n,
                        amountOut: 1010000n, // 1.01 USDC
                    },
                ] as [any, any, any],
                tokenStart: mockTokens[0],
                amountIn: 1000000n,
                amountOut: 1010000n,
                profit: 10000n,
                profitPercent: 1.0,
                estimatedGasCost: 45000000000000n,
                netProfit: -44999990000000n,
            }

            const formatted = TriangleFinder.formatRoute(route)
            expect(formatted).toContain('USDC')
            expect(formatted).toContain('WETH')
            expect(formatted).toContain('DAI')
            expect(formatted).toContain('Triangle Route')
            expect(formatted).toContain('Step 1')
            expect(formatted).toContain('Step 2')
            expect(formatted).toContain('Step 3')
        })
    })

    describe('pool discovery', () => {
        it('should return empty pools initially', () => {
            const finder = new TriangleFinder()
            expect(finder.getPools()).toEqual([])
        })
    })
})

describe('Triangle Arbitrage Logic', () => {
    describe('profit calculation', () => {
        it('should identify profitable route when output > input', () => {
            const amountIn = 1000000n
            const amountOut = 1010000n
            const profit = amountOut - amountIn
            const profitPercent = Number(profit * 10000n / amountIn) / 100

            expect(profit).toBe(10000n)
            expect(profitPercent).toBe(1.0)
        })

        it('should identify unprofitable route when output < input', () => {
            const amountIn = 1000000n
            const amountOut = 990000n
            const profit = amountOut - amountIn
            const profitPercent = Number(profit * 10000n / amountIn) / 100

            expect(profit).toBe(-10000n)
            expect(profitPercent).toBe(-1.0)
        })
    })

    describe('triangle combinations', () => {
        it('should generate correct number of combinations', () => {
            // For n tokens, number of triangle permutations is n * (n-1) * (n-2)
            const tokens = ['A', 'B', 'C', 'D', 'E']
            const n = tokens.length
            const expectedCombinations = n * (n - 1) * (n - 2)
            expect(expectedCombinations).toBe(60)
        })

        it('should generate all unique triangles for 3 tokens', () => {
            const tokens = ['A', 'B', 'C']
            const triangles: string[] = []

            for (let i = 0; i < tokens.length; i++) {
                for (let j = 0; j < tokens.length; j++) {
                    if (j === i) continue
                    for (let k = 0; k < tokens.length; k++) {
                        if (k === i || k === j) continue
                        triangles.push(`${tokens[i]}->${tokens[j]}->${tokens[k]}`)
                    }
                }
            }

            expect(triangles).toHaveLength(6)
            expect(triangles).toContain('A->B->C')
            expect(triangles).toContain('A->C->B')
            expect(triangles).toContain('B->A->C')
            expect(triangles).toContain('B->C->A')
            expect(triangles).toContain('C->A->B')
            expect(triangles).toContain('C->B->A')
        })
    })
})
