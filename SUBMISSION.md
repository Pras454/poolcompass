# Long Tail track 2 submission package — PoolCompass

Status: BUILT + TESTED 11 Dec 2026, NOT yet submitted.
Blocked only on live-browser steps (generic subagent cannot operate the browser):
1. Create public GitHub repo `Pras454/poolcompass` in browser (PAT POST /user/repos = 403),
   push files from this folder, enable GitHub Pages → https://pras454.github.io/poolcompass/
2. Upload `video/poolcompass-demo.mp4` (137.7s, English) to YouTube unlisted, AI-use label as required.
3. Submit on Superteam listing below from the existing account; verify button becomes
   "Edit Submission" and fields reopen saved. No wallet signature/payment expected
   (track 1 submit needed none); stop and report if a personal signature is demanded.

## Verified official rules (Superteam listing, crawled 11 Dec 2026 07:30 UTC)

- Listing: https://superteam.fun/earn/listing/long-tail-trading-and-financial-markets-with-coingecko-data/
- "One project, one track. A team may enter several tracks with different projects and win once per track."
- FAQ: "Can I enter more than one track? Yes, with a different project in each."
- Eligibility: individuals and teams worldwide; built during hackathon; CoinGecko data core;
  must use Solana (onchain data / wallet / program); never commit API keys.
- Deadline: 15 Dec 2026 23:59 UTC = 16 Dec 2026 06:59 WIB. Results 22 Dec 2026.
- Prizes Trading track: 1st $3,000 USDC, 2nd $2,000, 3rd $1,250 (+ API plans; 4th/5th plan only).
- Other open tracks: AI Agents, Consumer Apps, Seeker Mobile Apps (native Android — not feasible).
  Analytics track already submitted with LongTail Lens (305 submissions at submit time).

## Form fields (ready to paste)

- Project name: PoolCompass
- One-line pitch: Size a Solana LP position before you deposit — CoinGecko pool data, fee income versus impermanent loss, break-even days and price scenarios.
- Track: Trading & Financial Markets
- Live demo: https://pras454.github.io/poolcompass/
- GitHub repository: https://github.com/Pras454/poolcompass
- Demo video (≤3 min): <YouTube unlisted URL after upload>
- Role of the CoinGecko API: CoinGecko supplies each Solana token's real DEX pools (reserve/TVL, 24h volume, prices) via the onchain tokens/{mint}/pools endpoint; reserve and volume drive the fee-share estimate, pools are ranked by volume, and every data screen credits "Data by CoinGecko API". The API key is pasted at runtime, kept only in the tab, and never committed.
- How the project uses Solana: The app verifies the token mint through Solana JSON-RPC (getAccountInfo jsonParsed for decimals, getSlot for a live freshness proof) and plans positions in Solana DEX pools. Paper planning only — no wallet connection or transactions, which the track FAQ explicitly allows.
- Team X handle: @NeuralFox17

## Evidence already gathered

- CoinGecko key live: plan Other, 500 req/min, 499,994 credits remaining (11 Dec 2026).
- CoinGecko pools endpoint live HTTP 200 for wSOL mint (20 pools returned).
- Solana RPC live: getSlot returned 480119681 via publicnode (11 Dec 2026).
- Math unit tests pass: `node test.js` (IL anchors 0.5x/1x/2x/4x, fee-share, break-even).
- Example plan verified: $1,000, $42M reserve, $18.5M vol, 0.25% fee, 30d, +50% →
  fees $33.03, IL −2.02% (−$20.20), net +$12.83, break-even 18.3 days.
- Screenshots: screenshots/desktop.png, screenshots/mobile.png (fallback snapshot labelled;
  headless browser could not reach Solana RPC, UI degrades gracefully with a warning).
- Video: video/poolcompass-demo.mp4, 137.7s, full English narration + on-screen text.

## Distinctness vs LongTail Lens (Analytics track)

Different user (LP/trader vs safety checker), different question (fee vs IL sizing vs mint
authority risk), different CoinGecko endpoint (token pools vs token price), different math
(constant-product IL + fee-share vs authority scoring), no shared code or screens.
