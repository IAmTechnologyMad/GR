const fs = require('fs');
const config = require('./config');

// ─── Fetch gold spot price (USD/oz) from Metals.live ──────────────────────
async function fetchGoldSpotUSD() {
  const res = await fetch('https://api.metals.live/v1/spot/gold');
  if (!res.ok) throw new Error(`Metals.live API error: ${res.status}`);
  const data = await res.json();
  // Returns array like [{ gold: 3045.12 }] or similar
  if (Array.isArray(data) && data.length > 0) {
    return data[0].gold || data[0].price;
  }
  throw new Error('Unexpected Metals.live response format');
}

// ─── Fetch USD → INR exchange rate ────────────────────────────────────────
async function fetchUSDtoINR() {
  const res = await fetch('https://open.er-api.com/v6/latest/USD');
  if (!res.ok) throw new Error(`Exchange rate API error: ${res.status}`);
  const data = await res.json();
  return data.rates.INR;
}

// ─── Get gold price in INR per gram ───────────────────────────────────────
const TROY_OZ_TO_GRAMS = 31.1035;

async function getGoldRateINR() {
  const [spotUSD, usdToInr] = await Promise.all([
    fetchGoldSpotUSD(),
    fetchUSDtoINR(),
  ]);

  const pricePerOzINR = spotUSD * usdToInr;
  const pricePerGramINR = pricePerOzINR / TROY_OZ_TO_GRAMS;

  return {
    spotUSD,
    usdToInr,
    pricePerOzINR: Math.round(pricePerOzINR * 100) / 100,
    pricePerGramINR: Math.round(pricePerGramINR * 100) / 100,
    timestamp: new Date().toISOString(),
  };
}

// ─── Price history management ─────────────────────────────────────────────
function loadPriceHistory() {
  try {
    const raw = fs.readFileSync(config.priceHistoryPath, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function savePriceHistory(history) {
  const dir = require('path').dirname(config.priceHistoryPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(config.priceHistoryPath, JSON.stringify(history, null, 2));
}

function addPriceSnapshot(rateData) {
  const history = loadPriceHistory();
  history.push({
    pricePerGramINR: rateData.pricePerGramINR,
    spotUSD: rateData.spotUSD,
    usdToInr: rateData.usdToInr,
    timestamp: rateData.timestamp,
  });
  // Keep last 90 days of data (approx 8 snapshots/day × 90 = 720)
  if (history.length > 720) history.splice(0, history.length - 720);
  savePriceHistory(history);
  return history;
}

module.exports = {
  getGoldRateINR,
  loadPriceHistory,
  addPriceSnapshot,
};
