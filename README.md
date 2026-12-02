# BTC 24h scalp bot

Long-only cbBTC/USDC bot for the make.fun BTC 24h race on 1-minute bars.

Strategy:
- Big dip: 60-minute return below -120 bps, buy $500, take profit +100 bps, stop loss -80 bps.
- Scalp: 10-minute return below -40 bps, buy $100, take profit +20 bps, stop loss -30 bps.
- One position at a time, whole-position sells, max slippage 100 bps.

Official grade-local on the published 1,440-bar dev window (2026-12-02 02:00 to 2026-12-03 02:00 CST),
driver process, fill at next open, 4 bps fee + 2 bps slippage + pool impact:
net PnL +$5.47, 12 filled trades, win rate 66.7%, max drawdown 0.40%, fees $0.80,
2x fees net PnL +$4.67, guardrails met, ranked yes.

Entry: `main.ts` (Node 22), `vendor/makefun-bars.ts` is the kit SDK shim.
