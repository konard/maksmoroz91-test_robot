# Arbitrum Triangle Arbitrage Finder

A TypeScript tool for finding profitable triangle arbitrage routes (A -> B -> C -> A) across DEX exchanges on Arbitrum network.

## Features

- **Multi-DEX Support**: Scans Uniswap V3, SushiSwap V3, and Camelot V3 pools
- **Triangle Route Discovery**: Finds all possible A -> B -> C -> A arbitrage paths
- **Profitability Calculation**: Calculates profit including slippage and fees
- **Gas Cost Estimation**: Includes Arbitrum gas costs in profit calculations
- **Configurable Tokens**: Pre-configured with major tokens (USDC, USDT, DAI, WETH, WBTC)

## Installation

```bash
npm install
```

## Quick Start

```typescript
import { findTriangleArbitrage, TriangleFinder } from './src/index.js'

// Quick start - search with default tokens
const results = await findTriangleArbitrage()
console.log(`Found ${results.routes.length} profitable routes`)

// Display best route
if (results.routes.length > 0) {
    console.log(TriangleFinder.formatRoute(results.routes[0]))
}
```

## Usage

### Basic Usage

```typescript
import { TriangleFinder, TOKENS } from './src/index.js'

const finder = new TriangleFinder(undefined, {
    minProfitPercent: 0.1,    // Minimum 0.1% profit
    includeGasCost: true,     // Include gas in calculations
    verbose: true,            // Enable logging
})

const tokens = [TOKENS.USDC, TOKENS.WETH, TOKENS.DAI]
const results = await finder.findArbitrage(tokens)

console.log(`Found ${results.routes.length} profitable routes`)
```

### Custom Tokens

```typescript
import { getAddress } from 'viem'
import { TriangleFinder } from './src/index.js'
import type { Token } from './src/types/index.js'

const customTokens: Token[] = [
    {
        symbol: 'USDC',
        address: getAddress('0xaf88d065e77c8cC2239327C5EDb3A432268e5831'),
        decimals: 6,
    },
    {
        symbol: 'ARB',
        address: getAddress('0x912CE59144191C1204E64559FE8253a0e49E6548'),
        decimals: 18,
    },
    // Add more tokens...
]

const finder = new TriangleFinder()
const results = await finder.findArbitrage(customTokens)
```

### Custom RPC URL

```typescript
const finder = new TriangleFinder('https://your-rpc-url.com')
```

## Pre-configured Tokens

The following tokens are pre-configured for Arbitrum:

| Token | Address | Decimals |
|-------|---------|----------|
| USDC | `0xaf88d065e77c8cC2239327C5EDb3A432268e5831` | 6 |
| USDT | `0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9` | 6 |
| DAI | `0xDA10009cBd5D07dd0CECc66161FC93D7c9000da1` | 18 |
| WETH | `0x82aF49447D8a07e3bd95BD0d56f35241523fBab1` | 18 |
| WBTC | `0x2f2a2543B76A4166549F7aaB2e75Bef0aefC5B0f` | 8 |

## Supported DEXes

- **Uniswap V3** - Factory: `0x1F98431c8aD98523631AE4a59f267346ea31F984`
- **SushiSwap V3** - Factory: `0x1af415a1EbA07a4986a52B6f2e7dE7003D82231e`
- **Camelot V3** - Factory: `0x1a3c9B1d2F0529D97f2afC5136Cc23e58f1FD35B`

## How It Works

1. **Pool Discovery**: Scans all configured DEXes for liquidity pools between token pairs
2. **Route Generation**: Generates all possible triangle combinations (A->B->C->A)
3. **Price Calculation**: Calculates output amounts using pool sqrtPriceX96 and fees
4. **Profit Analysis**: Identifies routes where final amount > initial amount
5. **Gas Estimation**: Includes estimated gas costs for Arbitrum execution

## Triangle Arbitrage Explanation

Triangle arbitrage exploits price discrepancies across three trading pairs:

```
    A ─────→ B
    ↑        │
    │        ↓
    └─── C ←─┘
```

If you start with token A, swap to B, then to C, and back to A, you profit when:
- `Amount_A_final > Amount_A_initial`

This can happen due to:
- Price differences between DEXes
- Different fee tiers on the same DEX
- Temporary market inefficiencies

## Configuration Options

```typescript
interface ArbitrageFinderOptions {
    minProfitPercent?: number    // Minimum profit % to report (default: 0.1)
    maxSlippage?: number         // Maximum slippage tolerance (default: 0.5)
    simulationAmount?: bigint    // Amount to simulate with (default: 1e18)
    includeGasCost?: boolean     // Include gas in calculations (default: true)
    gasPriceWei?: bigint         // Gas price in wei (default: 0.1 gwei)
    verbose?: boolean            // Enable logging (default: false)
}
```

## Development

```bash
# Install dependencies
npm install

# Run tests
npm test

# Build
npm run build

# Run directly
npm start
```

## Disclaimer

This tool is for educational and research purposes only. Triangle arbitrage opportunities are:
- **Rare**: Most markets are efficient
- **Fleeting**: Opportunities disappear in milliseconds
- **Competitive**: MEV bots and arbitrageurs compete for them
- **Risky**: Transaction failures can result in gas losses

Always understand the risks before attempting any arbitrage strategy.

## License

MIT
