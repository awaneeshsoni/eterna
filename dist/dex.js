"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dexRouter = exports.MockDexRouter = void 0;
const crypto_1 = require("crypto");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
class MockDexRouter {
    constructor() {
        this.basePrice = 100;
    }
    async getRaydiumQuote(tokenIn, tokenOut, amount) {
        await sleep(2000);
        const price = this.basePrice * (0.98 + Math.random() * 0.04);
        return { price, fee: 0.003, dex: 'Raydium' };
    }
    async getMeteoraQuote(tokenIn, tokenOut, amount) {
        await sleep(2000);
        const price = this.basePrice * (0.97 + Math.random() * 0.05);
        return { price, fee: 0.002, dex: 'Meteora' };
    }
    async getBestQuote(tokenIn, tokenOut, amount, slippageTolerance) {
        // Handle wrapped SOL check
        if (tokenIn === 'SOL') {
            console.log('[Router] Native SOL detected. Will wrap to wSOL before querying pools.');
        }
        const [raydium, meteora] = await Promise.all([
            this.getRaydiumQuote(tokenIn, tokenOut, amount),
            this.getMeteoraQuote(tokenIn, tokenOut, amount),
        ]);
        // Log of routing decisions for transparency
        console.log(`[Router] Quote Comparison: Raydium(${raydium.price.toFixed(4)}) vs Meteora(${meteora.price.toFixed(4)})`);
        // Best DEX with better price/liquidity (Highest price is best for Swap Exact In)
        const best = raydium.price > meteora.price ? raydium : meteora;
        console.log(`[Router] Selected Best Route: ${best.dex}`);
        return best;
    }
    async executeSwap(dex, orderId) {
        console.log(`[Router] Executing swap on ${dex}...`);
        // Simulate 2-3 second execution
        await sleep(2000 + Math.random() * 1000);
        return {
            txHash: 'mock_tx_' + (0, crypto_1.randomUUID)(),
            executedPrice: this.basePrice,
        };
    }
}
exports.MockDexRouter = MockDexRouter;
exports.dexRouter = new MockDexRouter();
