const fs = require('fs');
const config = require('./config');

const TROY_OZ_TO_GRAMS = 31.1035;

// ─── Fetch gold spot price (USD/oz) from Yahoo Finance ────────────────────
async function fetchGoldSpotUSD() {
  // Yahoo Finance endpoint for Gold Futures (GC=F)
  const url =
    'https://query1.finance.yahoo.com/v8/finance/chart/GC=F?interval=1d&range=1d';
  const res = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    },
  });

  if (!res.ok) {
    // Fallback: try the v6 quote endpoint
    return await fetchGoldSpotFallback();
  }

  const data = await res.json();
  const meta = data?.chart?.result?.[0]?.meta;
  if (meta?.regularMarketPrice) {
    return meta.regularMarketPrice;
  }

  return await fetchGoldSpotFallback();
}

// ─── Fallback: Yahoo Finance quote endpoint ───────────────────────────────
async function fetchGoldSpotFallback() {
  const url =
    'https://query2.finance.yahoo.com/v6/finance/quote?symbols=GC=F';
  const res = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    },
  });

  if (!res.ok) {
    // Second fallback: use metals.live
    return await fetchGoldMetalsLive();
  }

  const data = await res.json();
  const price = data?.quoteResponse?.result?.[0]?.regularMarketPrice;
  if (price) return price;

  return await fetchGoldMetalsLive();
}

// ─── Third fallback: Metals.live API ──────────────────────────────────────
async function fetchGoldMetalsLive() {
  const res = await fetch('https://api.metals.live/v1/spot/gold');
  if (!res.ok) throw new Error(`All gold price APIs failed`);
  const data = await res.json();
  if (Array.isArray(data) && data.length > 0) {
    return data[0].gold || data[0].price;
  }
  throw new Error('All gold price APIs failed — unexpected format');
}

// ─── Fetch USD → INR exchange rate ────────────────────────────────────────
async function fetchUSDtoINR() {
  // Primary: open.er-api.com
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD');
    if (res.ok) {
      const data = await res.json();
      if (data?.rates?.INR) return data.rates.INR;
    }
  } catch (e) {
    console.warn('Primary exchange rate API failed:', e.message);
  }

  // Fallback: cdn.jsdelivr.net (Fawaz Ahmed's exchange rates)
  try {
    const res = await fetch(
      'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json'
    );
    if (res.ok) {
      const data = await res.json();
      if (data?.usd?.inr) return data.usd.inr;
    }
  } catch (e) {
    console.warn('Fallback exchange rate API failed:', e.message);
  }

  throw new Error('All exchange rate APIs failed');
}

// ─── Get gold price in INR per gram ───────────────────────────────────────
async function getGoldRateINR() {
  const [spotUSD, usdToInr] = await Promise.all([
    fetchGoldSpotUSD(),
    fetchUSDtoINR(),
  ]);

  const pricePerOzINR = spotUSD * usdToInr;
  const pricePerGramINR = pricePerOzINR / TROY_OZ_TO_GRAMS;

  return {
    spotUSD: Math.round(spotUSD * 100) / 100,
    usdToInr: Math.round(usdToInr * 100) / 100,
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
