# PoolCompass

A Solana liquidity-position planner built for the **Long Tail: a CoinGecko API Hackathon on Solana**
(Superteam × CoinGecko API, 1–15 Dec 2026), **Trading & Financial Markets** track.

Liquidity providers usually deposit first and discover impermanent loss later. PoolCompass answers
the question before any deposit: **will the fees beat the impermanent loss?**

Paste a Solana token mint and PoolCompass:

1. Loads the token's real pools from the **CoinGecko API** (reserve/TVL, 24h volume, prices).
2. Verifies the mint on **Solana JSON-RPC** (decimals + current slot as a freshness proof).
3. Sizes your position: pool share, estimated fee income and fee APR, impermanent loss,
   net versus simply holding, and break-even days.
4. Draws a price-scenario curve and table from −90% to +400% so the risk is visible, not hidden.

Paper planning only — no wallet connection, no signing, no transactions, no custody.

Data by CoinGecko API

## Why this is a different project

PoolCompass is an LP position-sizing tool for traders and treasuries. It shares no code, screens,
or workflow with the team's Analytics-track entry (a mint-authority risk screener): different user,
different question, different CoinGecko endpoints (token pools vs token price), different math
(constant-product IL and fee-share modelling vs authority scoring). It was built during the
hackathon window for the Trading & Financial Markets track.

## Run it

Static site, no build step:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

For live CoinGecko pools, paste an Analyst API key into the page (kept only in the browser tab,
never stored or committed). Without a key, Solana RPC data is still live and the pool list is a
clearly labelled FALLBACK demo snapshot so the full planner can still be judged end to end.
**Never commit a real key** — leaked keys disqualify Long Tail entries. See `.env.example`.

## How CoinGecko API is used

- `GET /api/v3/onchain/networks/solana/tokens/{mint}/pools` with the `x-cg-pro-api-key` header
  returns each pool's name, address, `reserve_in_usd`, `volume_usd.h24` and token prices.
- Pools are ranked by 24h volume; reserve and volume drive the fee-share estimate
  (`share = size / (reserve + size)`, `daily fees = share × volume24h × fee tier`).
- Every data screen credits "Data by CoinGecko API".

## How Solana is used

- `getAccountInfo` (jsonParsed) on the mint verifies it is a real Solana mint and reads decimals.
- `getSlot` shows the current Solana slot next to the plan, proving the on-chain read is live.
- The product plans positions in Solana DEX pools; execution is intentionally out of scope
  (paper trading is explicitly allowed by the track FAQ).

## Model and honesty notes

- Constant-product (x·y=k) 50/50 position: `IL = 2·√r/(1+r) − 1` for relative price ratio `r`.
- Fee income assumes 24h volume and reserve stay constant over the holding period.
- Concentrated-liquidity ranges, rewards emissions, gas and slippage are not modelled; the UI
  says so. Numbers are planning estimates, not profit promises. The track FAQ: "You don't need
  to show profits" — PoolCompass shows the risk instead.
- Math is unit-tested: `node test.js` (IL anchors at 0.5x/1x/2x/4x, fee-share, break-even).

## Screenshots

See `screenshots/` — planner inputs, pool list, position plan with scenario curve and table,
and the phone layout.

## License

MIT
