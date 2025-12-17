/**
 * Arbitrum Triangle Arbitrage Finder
 *
 * A tool for finding profitable triangle arbitrage routes (A -> B -> C -> A)
 * across DEX exchanges on Arbitrum network.
 */

export * from './types/index.js'
export * from './config/index.js'
export * from './dex/index.js'
export * from './arbitrage/index.js'

import { getAllTokens, TOKENS } from './config/tokens.js'
import { TriangleFinder } from './arbitrage/triangleFinder.js'
import type { ArbitrageFinderOptions } from './types/index.js'

/**
 * Quick start function to find triangle arbitrage opportunities
 *
 * @param rpcUrl - Optional custom RPC URL for Arbitrum
 * @param options - Optional configuration options
 * @returns Search results with profitable routes
 *
 * @example
 * ```typescript
 * import { findTriangleArbitrage } from 'arbitrum-triangle-arbitrage-finder'
 *
 * const results = await findTriangleArbitrage()
 * console.log(`Found ${results.routes.length} profitable routes`)
 * ```
 */
export async function findTriangleArbitrage(
    rpcUrl?: string,
    options: ArbitrageFinderOptions = {}
) {
    const finder = new TriangleFinder(rpcUrl, options)
    const tokens = getAllTokens()
    return await finder.findArbitrage(tokens)
}

// Run if executed directly
const isMain = process.argv[1]?.endsWith('index.ts') || process.argv[1]?.endsWith('index.js')

if (isMain) {
    console.log('🔺 Arbitrum Triangle Arbitrage Finder')
    console.log('=====================================\n')
    console.log('Configured tokens:', Object.keys(TOKENS).join(', '))
    console.log('\nSearching for arbitrage opportunities...\n')

    findTriangleArbitrage(undefined, { verbose: true })
        .then(results => {
            console.log('\n=====================================')
            console.log(`✅ Search completed in ${results.executionTimeMs}ms`)
            console.log(`📊 Pools scanned: ${results.poolsScanned}`)
            console.log(`💰 Profitable routes found: ${results.routes.length}`)

            if (results.routes.length > 0) {
                console.log('\n🏆 Top profitable routes:')
                results.routes.slice(0, 5).forEach((route, i) => {
                    console.log(`\n#${i + 1}:`)
                    console.log(TriangleFinder.formatRoute(route))
                })
            } else {
                console.log('\n⚠️  No profitable routes found at current market conditions.')
                console.log('   This is normal - arbitrage opportunities are rare and fleeting.')
            }
        })
        .catch(error => {
            console.error('Error:', error)
            process.exit(1)
        })
}
