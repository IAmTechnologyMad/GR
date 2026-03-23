const { loadPriceHistory } = require('./goldService');

// ─── Simple Moving Average ───────────────────────────────────────────────
function sma(prices, period) {
  if (prices.length < period) return null;
  const slice = prices.slice(-period);
  return slice.reduce((sum, p) => sum + p, 0) / period;
}

// ─── Calculate % change ──────────────────────────────────────────────────
function percentChange(oldVal, newVal) {
  if (oldVal === 0) return 0;
  return ((newVal - oldVal) / oldVal) * 100;
}

// ─── Generate insights from price history ─────────────────────────────────
function generateInsight() {
  const history = loadPriceHistory();

  if (history.length < 2) {
    return {
      message: '📊 *Not enough data yet.* Keep the bot running to collect price history for meaningful insights!',
      prediction: 'neutral',
    };
  }

  const prices = history.map((h) => h.pricePerGramINR);
  const latest = prices[prices.length - 1];
  const previous = prices[prices.length - 2];

  // Today's data
  const todayEntries = history.filter((h) => {
    const entryDate = new Date(h.timestamp).toDateString();
    const today = new Date().toDateString();
    return entryDate === today;
  });

  const todayPrices = todayEntries.map((h) => h.pricePerGramINR);
  const dayHigh = todayPrices.length > 0 ? Math.max(...todayPrices) : latest;
  const dayLow = todayPrices.length > 0 ? Math.min(...todayPrices) : latest;
  const dayOpen = todayPrices.length > 0 ? todayPrices[0] : previous;
  const dayChange = percentChange(dayOpen, latest);

  // Moving averages
  const sma3 = sma(prices, 3);
  const sma7 = sma(prices, 7);
  const sma14 = sma(prices, 14);

  // Trend prediction
  let prediction = 'neutral';
  let predictionText = '➡️ *Sideways* — No clear trend';
  let confidence = 'Low';

  if (sma3 !== null && sma7 !== null) {
    const smaDiff = ((sma3 - sma7) / sma7) * 100;

    if (smaDiff > 0.5) {
      prediction = 'bullish';
      predictionText = '🟢 *Bullish* — Short-term uptrend detected';
      confidence = smaDiff > 1.5 ? 'High' : 'Medium';
    } else if (smaDiff < -0.5) {
      prediction = 'bearish';
      predictionText = '🔴 *Bearish* — Short-term downtrend detected';
      confidence = smaDiff < -1.5 ? 'High' : 'Medium';
    }
  }

  // Volatility (standard deviation of recent prices)
  const recentPrices = prices.slice(-7);
  const mean = recentPrices.reduce((a, b) => a + b, 0) / recentPrices.length;
  const volatility = Math.sqrt(
    recentPrices.reduce((sum, p) => sum + Math.pow(p - mean, 2), 0) / recentPrices.length
  );
  const volatilityPercent = (volatility / mean) * 100;

  let volatilityLabel = '🟢 Low';
  if (volatilityPercent > 2) volatilityLabel = '🔴 High';
  else if (volatilityPercent > 0.5) volatilityLabel = '🟡 Moderate';

  // Support & resistance (simple min/max of last 14 data points)
  const last14 = prices.slice(-14);
  const support = Math.min(...last14);
  const resistance = Math.max(...last14);

  const message = `
🔮 *END-OF-DAY MARKET INSIGHT*
━━━━━━━━━━━━━━━━━━━━

📊 *Today's Summary*
   Open: \`₹${Math.round(dayOpen).toLocaleString('en-IN')}/g\`
   High: \`₹${Math.round(dayHigh).toLocaleString('en-IN')}/g\`
   Low: \`₹${Math.round(dayLow).toLocaleString('en-IN')}/g\`
   Close: \`₹${Math.round(latest).toLocaleString('en-IN')}/g\`
   Day Change: \`${dayChange >= 0 ? '+' : ''}${dayChange.toFixed(2)}%\`

📈 *Technical Indicators*
   SMA(3): \`₹${sma3 ? Math.round(sma3).toLocaleString('en-IN') : 'N/A'}\`
   SMA(7): \`₹${sma7 ? Math.round(sma7).toLocaleString('en-IN') : 'N/A'}\`
   SMA(14): \`₹${sma14 ? Math.round(sma14).toLocaleString('en-IN') : 'N/A'}\`
   Volatility: ${volatilityLabel} (${volatilityPercent.toFixed(2)}%)

🛡️ *Key Levels (14-period)*
   Support: \`₹${Math.round(support).toLocaleString('en-IN')}/g\`
   Resistance: \`₹${Math.round(resistance).toLocaleString('en-IN')}/g\`

🔮 *Tomorrow's Prediction*
   ${predictionText}
   Confidence: *${confidence}*

━━━━━━━━━━━━━━━━━━━━
_⚠️ Predictions are based on simple trend analysis and not financial advice._`;

  return { message, prediction, confidence };
}

module.exports = { generateInsight };
