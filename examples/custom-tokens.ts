/**
 * Custom tokens example for Arbitrum Triangle Arbitrage Finder
 *
 * This example demonstrates how to use custom token configurations
 * for finding triangle arbitrage opportunities.
 */

import { getAddress } from 'viem'
import { TriangleFinder } from '../src/arbitrage/triangleFinder.js'
import type { Token } from '../src/types/index.js'

// Define custom tokens (you can add any ERC20 token on Arbitrum)
const customTokens: Token[] = [
    {
        symbol: 'USDC',
        address: getAddress('0xaf88d065e77c8cC2239327C5EDb3A432268e5831'),
        decimals: 6,
    },
    {
        symbol: 'WETH',
        address: getAddress('0x82aF49447D8a07e3bd95BD0d56f35241523fBab1'),
        decimals: 18,
    },
    {
        symbol: 'ARB',
        address: getAddress('0x912CE59144191C1204E64559FE8253a0e49E6548'),
        decimals: 18,
    },
    {
        symbol: 'GMX',
        address: getAddress('0xfc5A1A6EB076a2C7aD06eD22C90d7E710E35ad0a'),
        decimals: 18,
    },
    {
        symbol: 'LINK',
        address: getAddress('0xf97f4df75117a78c1A5a0DBb814Af92458539FB4'),
        decimals: 18,
    },
]

async function main() {
    console.log('🔺 Custom Tokens Triangle Arbitrage Search')
    console.log('==========================================\n')

    console.log('Searching with custom tokens:')
    customTokens.forEach(t => console.log(`  - ${t.symbol}: ${t.address}`))

    const finder = new TriangleFinder(undefined, {
        minProfitPercent: 0.05,
        verbose: true,
    })

    try {
        const results = await finder.findArbitrage(customTokens)

        console.log('\n==========================================')
        console.log(`Search completed in ${results.executionTimeMs}ms`)
        console.log(`Pools discovered: ${results.poolsScanned}`)
        console.log(`Profitable routes: ${results.routes.length}`)

        if (results.routes.length > 0) {
            console.log('\nTop 5 opportunities:')
            results.routes.slice(0, 5).forEach((route, i) => {
                const [s1, s2, s3] = route.steps
                console.log(
                    `#${i + 1}: ${s1.tokenIn.symbol} -> ${s1.tokenOut.symbol} -> ${s2.tokenOut.symbol} -> ${s3.tokenOut.symbol} ` +
                    `(${route.profitPercent.toFixed(4)}% profit)`
                )
            })
        }
    } catch (error) {
        console.error('Search failed:', error)
    }
}

main().catch(console.error)
