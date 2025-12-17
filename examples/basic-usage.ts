/**
 * Basic usage example for Arbitrum Triangle Arbitrage Finder
 *
 * This example demonstrates how to find triangle arbitrage opportunities
 * across DEX exchanges on Arbitrum network.
 */

import { findTriangleArbitrage, TriangleFinder, TOKENS, getAllTokens } from '../src/index.js'

async function main() {
    console.log('🔺 Arbitrum Triangle Arbitrage Finder - Basic Example')
    console.log('======================================================\n')

    // Method 1: Quick start with default settings
    console.log('Method 1: Using findTriangleArbitrage() helper function')
    console.log('--------------------------------------------------------')

    try {
        const results = await findTriangleArbitrage(undefined, {
            minProfitPercent: 0.05, // Find routes with at least 0.05% profit
            verbose: false,
        })

        console.log(`✅ Search completed in ${results.executionTimeMs}ms`)
        console.log(`📊 Tokens scanned: ${results.tokensScanned.join(', ')}`)
        console.log(`📊 Pools found: ${results.poolsScanned}`)
        console.log(`💰 Profitable routes: ${results.routes.length}`)

        if (results.routes.length > 0) {
            console.log('\n🏆 Best opportunity:')
            console.log(TriangleFinder.formatRoute(results.routes[0]))
        }
    } catch (error) {
        console.log('Could not complete search (likely no RPC access):', error)
    }

    // Method 2: Using TriangleFinder class directly
    console.log('\n\nMethod 2: Using TriangleFinder class directly')
    console.log('----------------------------------------------')

    const finder = new TriangleFinder(undefined, {
        minProfitPercent: 0.1,
        includeGasCost: true,
        gasPriceWei: 100000000n, // 0.1 gwei
        verbose: true,
    })

    // You can specify custom tokens
    const customTokens = [TOKENS.USDC, TOKENS.WETH, TOKENS.DAI]

    try {
        // Initialize pool discovery
        await finder.initialize(customTokens)

        // Search for arbitrage with specific amount
        const amountToTrade = 1000_000000n // 1000 USDC (6 decimals)
        const results = await finder.findArbitrage(customTokens, amountToTrade)

        console.log('\n📊 Results:')
        console.log(`   Routes found: ${results.routes.length}`)

        if (results.routes.length > 0) {
            results.routes.slice(0, 3).forEach((route, i) => {
                console.log(`\n--- Route #${i + 1} ---`)
                console.log(TriangleFinder.formatRoute(route))
            })
        }
    } catch (error) {
        console.log('Could not complete search:', error)
    }
}

main().catch(console.error)
