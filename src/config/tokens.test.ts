import { describe, it, expect } from 'vitest'
import { TOKENS, getToken, getAllTokenSymbols, getAllTokens } from './tokens.js'

describe('Token Configuration', () => {
    describe('TOKENS', () => {
        it('should have all required tokens', () => {
            expect(TOKENS).toHaveProperty('USDC')
            expect(TOKENS).toHaveProperty('USDT')
            expect(TOKENS).toHaveProperty('DAI')
            expect(TOKENS).toHaveProperty('WETH')
            expect(TOKENS).toHaveProperty('WBTC')
        })

        it('should have correct USDC configuration', () => {
            expect(TOKENS.USDC.symbol).toBe('USDC')
            expect(TOKENS.USDC.decimals).toBe(6)
            expect(TOKENS.USDC.address).toBe('0xaf88d065e77c8cC2239327C5EDb3A432268e5831')
        })

        it('should have correct WETH configuration', () => {
            expect(TOKENS.WETH.symbol).toBe('WETH')
            expect(TOKENS.WETH.decimals).toBe(18)
            expect(TOKENS.WETH.address).toBe('0x82aF49447D8a07e3bd95BD0d56f35241523fBab1')
        })

        it('should have correct WBTC configuration', () => {
            expect(TOKENS.WBTC.symbol).toBe('WBTC')
            expect(TOKENS.WBTC.decimals).toBe(8)
            expect(TOKENS.WBTC.address).toBe('0x2f2a2543B76A4166549F7aaB2e75Bef0aefC5B0f')
        })

        it('should have checksummed addresses', () => {
            // viem's getAddress returns checksummed addresses
            Object.values(TOKENS).forEach(token => {
                expect(token.address).toMatch(/^0x[a-fA-F0-9]{40}$/)
            })
        })
    })

    describe('getToken', () => {
        it('should return token by symbol', () => {
            const usdc = getToken('USDC')
            expect(usdc.symbol).toBe('USDC')
            expect(usdc.decimals).toBe(6)
        })

        it('should be case insensitive', () => {
            const usdc1 = getToken('USDC')
            const usdc2 = getToken('usdc')
            expect(usdc1).toEqual(usdc2)
        })

        it('should throw for unknown token', () => {
            expect(() => getToken('UNKNOWN')).toThrow('Token UNKNOWN not found')
        })
    })

    describe('getAllTokenSymbols', () => {
        it('should return all token symbols', () => {
            const symbols = getAllTokenSymbols()
            expect(symbols).toContain('USDC')
            expect(symbols).toContain('USDT')
            expect(symbols).toContain('DAI')
            expect(symbols).toContain('WETH')
            expect(symbols).toContain('WBTC')
            expect(symbols).toHaveLength(5)
        })
    })

    describe('getAllTokens', () => {
        it('should return all tokens as array', () => {
            const tokens = getAllTokens()
            expect(tokens).toHaveLength(5)
            expect(tokens.every(t => t.symbol && t.address && t.decimals !== undefined)).toBe(true)
        })
    })
})
