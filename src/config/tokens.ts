import { getAddress } from 'viem'
import type { TokenMap } from '../types/index.js'

/**
 * Pre-configured tokens on Arbitrum network
 * These are the main tokens used for triangle arbitrage
 */
export const TOKENS: TokenMap = {
    USDC: {
        symbol: 'USDC',
        address: getAddress('0xaf88d065e77c8cC2239327C5EDb3A432268e5831'),
        decimals: 6,
    },
    USDT: {
        symbol: 'USDT',
        address: getAddress('0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9'),
        decimals: 6,
    },
    DAI: {
        symbol: 'DAI',
        address: getAddress('0xDA10009cBd5D07dd0CECc66161FC93D7c9000da1'),
        decimals: 18,
    },
    WETH: {
        symbol: 'WETH',
        address: getAddress('0x82aF49447D8a07e3bd95BD0d56f35241523fBab1'),
        decimals: 18,
    },
    WBTC: {
        symbol: 'WBTC',
        address: getAddress('0x2f2a2543B76A4166549F7aaB2e75Bef0aefC5B0f'),
        decimals: 8,
    },
}

/**
 * Get token by symbol
 */
export function getToken(symbol: string) {
    const token = TOKENS[symbol.toUpperCase()]
    if (!token) {
        throw new Error(`Token ${symbol} not found`)
    }
    return token
}

/**
 * Get all token symbols
 */
export function getAllTokenSymbols(): string[] {
    return Object.keys(TOKENS)
}

/**
 * Get all tokens as array
 */
export function getAllTokens() {
    return Object.values(TOKENS)
}
