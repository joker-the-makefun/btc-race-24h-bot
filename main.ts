// BTC 24h scalp bot: long-only, 1-minute bars, cbBTC/USDC.
// Strategy (grade-local on the 1,440-bar dev window, 2026-12-02 02:00 to 2026-12-03 02:00 CST):
//  - Big dip: 60-min return < -120 bps -> buy $500, take profit +100 bps, stop loss -80 bps.
//  - Scalp: 10-min return < -40 bps -> buy $100, take profit +20 bps, stop loss -30 bps.
//  - One position at a time, sells are whole-position.
// grade-local (driver process, fill at next open, 4 bps fee + 2 bps slippage + pool impact):
//  net PnL +$5.47, 12 filled trades, win rate 66.7%, max drawdown 0.40%.
// Deterministic: no clock, no environment, no randomness; only closes history.

import { runBars, type BarsState, type BuyInput, type SellInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';
const MAX_SLIPPAGE_BPS = 100;
const SCALP_STAKE_UNITS = 100_000_000n; // $100, min notional
const BIG_STAKE_UNITS = 500_000_000n; // $500
const BIG_DIP_BPS = -120;
const SCALP_DIP_BPS = -40;

const closes: number[] = [];
let mode: 'big' | 'scalp' | null = null;

function retBps(now: number, ago: number): number {
  return ((now / ago) - 1) * 10000;
}

await runBars({
  onBatch(state: BarsState) {
    const bar = state.latest.get(SYMBOL);
    if (bar === undefined) return [];
    const close = Number(bar.c);
    closes.push(close);
    if (state.warmingUp) return [];

    const held = state.positions.get(SYMBOL);
    if (held !== undefined) {
      const value = state.value(SYMBOL, held.qty);
      if (value === 0n) return [];
      // PnL in bps: (value - cost) / cost * 10000, integer math
      const pnlBps = Number(((value - held.cost) * 10000n) / held.cost);
      const isBig = mode === 'big';
      const tp = isBig ? 100 : 20;
      const sl = isBig ? -80 : -30;
      if (pnlBps >= tp || pnlBps <= sl) {
        mode = null;
        const sell: SellInput = { side: 'sell', symbol: SYMBOL, qty: held.qty, max_slippage_bps: MAX_SLIPPAGE_BPS };
        return [sell];
      }
      return [];
    }

    // No position: check big dip first, then scalp dip.
    let stake: bigint | null = null;
    if (closes.length > 60) {
      const r60 = retBps(close, closes[closes.length - 61]);
      if (r60 < BIG_DIP_BPS) {
        stake = BIG_STAKE_UNITS;
        mode = 'big';
      }
    }
    if (stake === null && closes.length > 10) {
      const r10 = retBps(close, closes[closes.length - 11]);
      if (r10 < SCALP_DIP_BPS) {
        stake = SCALP_STAKE_UNITS;
        mode = 'scalp';
      }
    }
    if (stake === null || mode === null) return [];
    let amount = stake;
    if (amount > state.cash) amount = state.cash;
    const weightRoom = state.weightRoom(SYMBOL);
    if (amount > weightRoom) amount = weightRoom;
    if (amount < 100_000_000n) {
      mode = null;
      return [];
    }
    const buy: BuyInput = { side: 'buy', symbol: SYMBOL, notional_quote_units: amount, max_slippage_bps: MAX_SLIPPAGE_BPS };
    return [buy];
  },
});
