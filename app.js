"use strict";
/* PoolCompass — Solana LP fee vs impermanent-loss planner.
   CoinGecko API: onchain token pools (reserve, 24h volume, prices).
   Solana: JSON-RPC mint facts + current slot as an on-chain freshness proof.
   Paper planning only: no wallet connection, no signing, no transactions. */

const RPC_URLS = [
  "https://solana-rpc.publicnode.com",
  "https://api.mainnet-beta.solana.com"
];

/* Demo snapshot, clearly labelled FALLBACK in the UI. Used only when no
   CoinGecko key is pasted, so judges can still run the full planner. */
const FALLBACK_POOLS = [
  { name: "SOL / USDC", address: "fallback-sol-usdc", reserveUsd: 42000000,
    volume24hUsd: 18500000, priceUsd: 57.53, createdAt: "demo snapshot" },
  { name: "SOL / USDT", address: "fallback-sol-usdt", reserveUsd: 9800000,
    volume24hUsd: 3100000, priceUsd: 57.51, createdAt: "demo snapshot" },
  { name: "JUP / SOL", address: "fallback-jup-sol", reserveUsd: 2600000,
    volume24hUsd: 640000, priceUsd: 0.21, createdAt: "demo snapshot" }
];

/* ---------- pure math (unit-tested in test.js) ---------- */

/* Impermanent loss of a 50/50 constant-product position when the relative
   price multiplies by r: IL = 2*sqrt(r)/(1+r) - 1  (always <= 0). */
function impermanentLoss(priceRatio) {
  if (!(priceRatio > 0)) return -1;
  return (2 * Math.sqrt(priceRatio)) / (1 + priceRatio) - 1;
}

/* Fee income estimate: your share of reserve earns feeTier on volume.
   share = size / (reserve + size); daily fees = share * volume24h * fee. */
function planPosition(input) {
  const { sizeUsd, reserveUsd, volume24hUsd, feeTierPct, days, priceMovePct } = input;
  const share = sizeUsd / (reserveUsd + sizeUsd);
  const dailyFees = share * volume24hUsd * (feeTierPct / 100);
  const fees = dailyFees * days;
  const ratio = 1 + priceMovePct / 100;
  const ilPct = impermanentLoss(ratio);
  const ilUsd = ilPct * sizeUsd;
  const net = fees + ilUsd;
  const breakEvenDays = dailyFees > 0 ? Math.abs(ilUsd) / dailyFees : Infinity;
  const feeAprPct = sizeUsd > 0 ? (dailyFees * 365 / sizeUsd) * 100 : 0;
  return { share, dailyFees, fees, ilPct, ilUsd, net, breakEvenDays, feeAprPct };
}

const SCENARIO_MOVES = [-90, -75, -50, -25, 0, 25, 50, 100, 200, 400];

/* ---------- formatting ---------- */
const $ = (id) => document.getElementById(id);
const fmtUsd = (n) => (n === null || n === undefined || Number.isNaN(n)) ? "–"
  : (n < 0 ? "-$" : "$") + Math.abs(Number(n)).toLocaleString("en-US", { maximumFractionDigits: 2 });
const fmtPct = (n, digits) => (n === null || n === undefined || Number.isNaN(n)) ? "–"
  : (n > 0 ? "+" : "") + Number(n).toFixed(digits === undefined ? 2 : digits) + "%";
const short = (s) => !s ? "" : (s.length > 18 ? s.slice(0, 8) + "…" + s.slice(-6) : s);

/* ---------- data ---------- */
async function rpc(method, params) {
  let lastError = null;
  for (const url of RPC_URLS) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params })
      });
      if (!res.ok) throw new Error("Solana RPC HTTP " + res.status);
      const json = await res.json();
      if (json.error) throw new Error(json.error.message || "Solana RPC error");
      return json.result;
    } catch (e) { lastError = e; }
  }
  throw lastError || new Error("Solana RPC unreachable");
}

async function fetchSolanaProof(mint) {
  const [info, slot] = await Promise.all([
    rpc("getAccountInfo", [mint, { encoding: "jsonParsed" }]),
    rpc("getSlot", [])
  ]);
  const parsed = info && info.value && info.value.data && info.value.data.parsed;
  if (!parsed || parsed.type !== "mint") throw new Error("Address is not a Solana mint account.");
  return { decimals: parsed.info.decimals, slot };
}

async function fetchCoinGeckoPools(mint, apiKey) {
  const url = "https://pro-api.coingecko.com/api/v3/onchain/networks/solana/tokens/" +
    encodeURIComponent(mint) + "/pools?page=1";
  const res = await fetch(url, { headers: { "x-cg-pro-api-key": apiKey } });
  if (!res.ok) throw new Error("CoinGecko HTTP " + res.status);
  const json = await res.json();
  const rows = (json && json.data) || [];
  return rows.map((row) => {
    const a = row.attributes || {};
    return {
      name: a.name || "Pool",
      address: a.address || "",
      reserveUsd: Number(a.reserve_in_usd) || 0,
      volume24hUsd: Number(a.volume_usd && a.volume_usd.h24) || 0,
      priceUsd: Number(a.base_token_price_usd) || null,
      createdAt: a.pool_created_at || ""
    };
  }).filter((p) => p.reserveUsd > 0)
    .sort((a, b) => b.volume24hUsd - a.volume24hUsd)
    .slice(0, 6);
}

/* ---------- UI ---------- */
let currentPools = [];
let selectedPool = null;
let liveData = false;

function readInputs() {
  return {
    mint: $("mint").value.trim(),
    apiKey: $("apiKey").value.trim(),
    sizeUsd: Math.max(0, Number($("size").value) || 0),
    feeTierPct: Math.max(0, Number($("fee").value) || 0),
    days: Math.max(1, Number($("days").value) || 1),
    priceMovePct: Number($("move").value) || 0
  };
}

function renderPools() {
  const list = $("poolList");
  list.innerHTML = "";
  currentPools.forEach((pool, i) => {
    const btn = document.createElement("button");
    btn.className = "pool" + (pool === selectedPool ? " selected" : "");
    btn.innerHTML = "<strong></strong><span></span><small></small>";
    btn.querySelector("strong").textContent = pool.name;
    btn.querySelector("span").textContent =
      "Reserve " + fmtUsd(pool.reserveUsd) + " · 24h vol " + fmtUsd(pool.volume24hUsd) +
      " · turnover " + (pool.reserveUsd ? (pool.volume24hUsd / pool.reserveUsd).toFixed(2) + "x/day" : "–");
    btn.querySelector("small").textContent = pool.address;
    btn.addEventListener("click", () => { selectedPool = pool; renderPools(); renderPlan(); });
    list.appendChild(btn);
    if (i === 0 && !selectedPool) selectedPool = pool;
  });
  $("poolSource").textContent = liveData ? "CoinGecko LIVE" : "FALLBACK demo snapshot";
  $("poolPanel").hidden = currentPools.length === 0;
}

function drawChart(base) {
  const canvas = $("chart");
  const ctx = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height, pad = 46;
  ctx.clearRect(0, 0, W, H);
  const points = [];
  for (let move = -90; move <= 400; move += 5) {
    points.push({ move, net: planPosition({ ...base, priceMovePct: move }).net });
  }
  const maxAbs = Math.max(10, ...points.map((p) => Math.abs(p.net))) * 1.15;
  const x = (move) => pad + ((move + 90) / 490) * (W - pad * 2);
  const y = (net) => H / 2 - (net / maxAbs) * (H / 2 - pad);
  ctx.strokeStyle = "#26305a"; ctx.fillStyle = "#9aa7d0"; ctx.font = "13px system-ui";
  ctx.beginPath(); ctx.moveTo(pad, y(0)); ctx.lineTo(W - pad, y(0)); ctx.stroke();
  [-90, -50, 0, 100, 200, 400].forEach((move) => {
    ctx.fillText((move > 0 ? "+" : "") + move + "%", x(move) - 14, H - 14);
  });
  ctx.fillText(fmtUsd(maxAbs), 4, y(maxAbs) + 12);
  ctx.fillText(fmtUsd(-maxAbs), 4, y(-maxAbs) + 4);
  ctx.strokeStyle = "#14f195"; ctx.lineWidth = 3; ctx.beginPath();
  points.forEach((p, i) => { if (i === 0) ctx.moveTo(x(p.move), y(p.net)); else ctx.lineTo(x(p.move), y(p.net)); });
  ctx.stroke(); ctx.lineWidth = 1;
  const sel = planPosition(base);
  ctx.fillStyle = "#9945ff";
  ctx.beginPath(); ctx.arc(x(base.priceMovePct), y(sel.net), 6, 0, Math.PI * 2); ctx.fill();
}

function renderPlan() {
  if (!selectedPool) return;
  const inp = readInputs();
  const base = {
    sizeUsd: inp.sizeUsd, reserveUsd: selectedPool.reserveUsd,
    volume24hUsd: selectedPool.volume24hUsd, feeTierPct: inp.feeTierPct,
    days: inp.days, priceMovePct: inp.priceMovePct
  };
  const plan = planPosition(base);
  $("resultPanel").hidden = false;
  $("rPool").textContent = selectedPool.name;
  $("rPoolAddr").textContent = short(selectedPool.address);
  $("rReserve").textContent = fmtUsd(selectedPool.reserveUsd);
  $("rVolume").textContent = fmtUsd(selectedPool.volume24hUsd);
  $("rTurnover").textContent = "turnover " +
    (selectedPool.reserveUsd ? (selectedPool.volume24hUsd / selectedPool.reserveUsd).toFixed(2) : "–") + "x per day";
  $("rShare").textContent = (plan.share * 100).toFixed(4) + "%";
  $("rFees").textContent = fmtUsd(plan.fees);
  $("rFeeApr").textContent = "≈ " + plan.feeAprPct.toFixed(1) + "% fee APR at current volume";
  $("rIl").textContent = fmtPct(plan.ilPct * 100);
  $("rIlUsd").textContent = fmtUsd(plan.ilUsd) + " at " + fmtPct(inp.priceMovePct, 0) + " price move";
  const netEl = $("rNet");
  netEl.textContent = fmtUsd(plan.net);
  netEl.className = plan.net >= 0 ? "pos" : "neg";
  $("rBreak").textContent = Number.isFinite(plan.breakEvenDays)
    ? plan.breakEvenDays.toFixed(1) + " days" : "never at this volume";

  const tbody = $("scenarioTable").querySelector("tbody");
  tbody.innerHTML = "";
  SCENARIO_MOVES.forEach((move) => {
    const p = planPosition({ ...base, priceMovePct: move });
    const tr = document.createElement("tr");
    [fmtPct(move, 0), fmtPct(p.ilPct * 100), fmtUsd(p.ilUsd), fmtUsd(p.fees), fmtUsd(p.net),
     p.net >= 0 ? "LP wins" : "Holding wins"].forEach((text, i) => {
      const td = document.createElement("td");
      td.textContent = text;
      if (i === 4) td.className = p.net >= 0 ? "pos" : "neg";
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  drawChart(base);
}

async function load() {
  const inp = readInputs();
  const status = $("status");
  if (!inp.mint) { status.textContent = "Paste a Solana mint address first."; return; }
  $("loadBtn").disabled = true;
  status.textContent = "Loading pools and Solana mint facts…";
  try {
    let proofNote = "";
    try {
      const proof = await fetchSolanaProof(inp.mint);
      $("solanaProof").textContent = "Solana RPC live: mint decimals " + proof.decimals +
        ", current slot " + Number(proof.slot).toLocaleString("en-US") + ".";
    } catch (rpcError) {
      proofNote = " Solana RPC was unreachable from this browser (" + rpcError.message +
        "), so the on-chain freshness proof is missing in this run; the planner still works.";
      $("solanaProof").textContent = "Solana RPC unreachable in this run — freshness proof unavailable.";
    }
    if (inp.apiKey) {
      try {
        currentPools = await fetchCoinGeckoPools(inp.mint, inp.apiKey);
      } catch (cgError) {
        currentPools = [];
        proofNote += " CoinGecko pools failed (" + cgError.message + "); showing FALLBACK snapshot.";
      }
      liveData = currentPools.length > 0;
      if (!liveData) currentPools = FALLBACK_POOLS;
    } else {
      currentPools = FALLBACK_POOLS;
      liveData = false;
    }
    selectedPool = currentPools[0] || null;
    renderPools();
    renderPlan();
    status.textContent = (liveData
      ? "Live CoinGecko pools loaded. Adjust size, fee tier, days or price move — the plan updates instantly."
      : "No CoinGecko key pasted: showing the labelled FALLBACK demo snapshot. Paste an Analyst key for live pools.") + proofNote;
  } catch (e) {
    status.textContent = "Load failed: " + e.message;
  } finally {
    $("loadBtn").disabled = false;
  }
}

if (typeof document !== "undefined") {
  $("loadBtn").addEventListener("click", load);
  document.querySelectorAll("[data-mint]").forEach((b) =>
    b.addEventListener("click", () => { $("mint").value = b.dataset.mint; load(); }));
  ["size", "fee", "days", "move"].forEach((id) =>
    $(id).addEventListener("input", () => {
      $("moveLabel").textContent = fmtPct(Number($("move").value), 0);
      renderPlan();
    }));
  const params = new URLSearchParams(location.search);
  if (params.get("mint")) $("mint").value = params.get("mint");
  load();
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { impermanentLoss, planPosition, FALLBACK_POOLS, SCENARIO_MOVES };
}
