const TelegramBot = require('node-telegram-bot-api');
const cron = require('node-cron');
const config = require('./config');
const { getGoldRateINR, addPriceSnapshot } = require('./goldService');
const { calculatePortfolio, formatPortfolioMessage } = require('./portfolio');
const { generateInsight } = require('./insights');

let bot;

function initBot() {
  bot = new TelegramBot(config.botToken, { polling: true });
  console.log('🤖 Telegram bot started (polling mode)');

  // Handle polling errors gracefully (e.g. 409 conflict on redeploy)
  bot.on('polling_error', (err) => {
    if (err.code === 'ETELEGRAM' && err.message.includes('409')) {
      console.warn('⚠️  Polling conflict — another instance may be running. Retrying...');
    } else {
      console.error('Polling error:', err.message);
    }
  });

  // ─── /start ─────────────────────────────────────────────────────────
  bot.onText(/\/start/, (msg) => {
    const chatId = msg.chat.id;
    bot.sendMessage(
      chatId,
      `
🪙 *Gold Tracker Bot*
━━━━━━━━━━━━━━━━━━━━

Welcome! I track gold prices and your investment.

*Your Investment:*
   🪙 ${config.investment.quantityGrams}g gold coin
   💰 Bought at ₹${config.investment.buyPricePerGram.toLocaleString('en-IN')}/g
   📦 Total: ₹${config.investment.totalCost.toLocaleString('en-IN')}

*Commands:*
   /rate — Current gold rate (₹/gram)
   /portfolio — Your P&L summary
   /insight — Market insight & prediction

*Auto Updates:*
   📊 Rate + P&L every 3 hours (9 AM – 9 PM IST)
   🔮 Daily insight at 9:30 PM IST

━━━━━━━━━━━━━━━━━━━━`,
      { parse_mode: 'Markdown' }
    );
  });

  // ─── /rate ──────────────────────────────────────────────────────────
  bot.onText(/\/rate/, async (msg) => {
    const chatId = msg.chat.id;
    try {
      const rate = await getGoldRateINR();
      addPriceSnapshot(rate);
      bot.sendMessage(
        chatId,
        `
💰 *LIVE GOLD RATE*
━━━━━━━━━━━━━━━━━━━━

🌍 Spot (USD): \`$${rate.spotUSD.toLocaleString('en-US')}/oz\`
💱 USD → INR: \`₹${rate.usdToInr}\`
🪙 Rate (INR): \`₹${rate.pricePerGramINR.toLocaleString('en-IN')}/gram\`

🕐 _${new Date(rate.timestamp).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}_
━━━━━━━━━━━━━━━━━━━━`,
        { parse_mode: 'Markdown' }
      );
    } catch (err) {
      console.error('Rate fetch error:', err.stack || err.message);
      bot.sendMessage(chatId, `❌ Failed to fetch gold rate.\n\n_Error: ${err.message}_`, { parse_mode: 'Markdown' });
    }
  });

  // ─── /portfolio ─────────────────────────────────────────────────────
  bot.onText(/\/portfolio/, async (msg) => {
    const chatId = msg.chat.id;
    try {
      const rate = await getGoldRateINR();
      addPriceSnapshot(rate);
      const portfolio = calculatePortfolio(rate.pricePerGramINR);
      bot.sendMessage(chatId, formatPortfolioMessage(portfolio), { parse_mode: 'Markdown' });
    } catch (err) {
      console.error('Portfolio error:', err.stack || err.message);
      bot.sendMessage(chatId, `❌ Failed to calculate portfolio.\n\n_Error: ${err.message}_`, { parse_mode: 'Markdown' });
    }
  });

  // ─── /insight ───────────────────────────────────────────────────────
  bot.onText(/\/insight/, (msg) => {
    const chatId = msg.chat.id;
    const insight = generateInsight();
    bot.sendMessage(chatId, insight.message, { parse_mode: 'Markdown' });
  });

  // ─── Scheduled: Rate + P&L every 3 hours (9AM - 9PM IST) ──────────
  // IST = UTC+5:30, so 9AM IST = 3:30 UTC, every 3 hours until 9PM IST = 15:30 UTC
  cron.schedule('30 3,6,9,12,15 * * *', async () => {
    try {
      console.log('⏰ Scheduled rate update...');
      const rate = await getGoldRateINR();
      addPriceSnapshot(rate);
      const portfolio = calculatePortfolio(rate.pricePerGramINR);

      const message = `
⏰ *SCHEDULED UPDATE*
━━━━━━━━━━━━━━━━━━━━

🪙 Gold Rate: \`₹${rate.pricePerGramINR.toLocaleString('en-IN')}/g\`
🌍 Spot: \`$${rate.spotUSD.toLocaleString('en-US')}/oz\`

${portfolio.isProfit ? '📈' : '📉'} Portfolio: \`${portfolio.isProfit ? '+' : ''}₹${Math.abs(portfolio.pnl).toLocaleString('en-IN')}\` (${portfolio.isProfit ? '+' : ''}${portfolio.pnlPercent}%)

🕐 _${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}_
━━━━━━━━━━━━━━━━━━━━`;

      bot.sendMessage(config.chatId, message, { parse_mode: 'Markdown' });
    } catch (err) {
      console.error('Scheduled update error:', err.message);
    }
  });

  // ─── Scheduled: End-of-day insight at 9:30 PM IST (16:00 UTC) ─────
  cron.schedule('0 16 * * *', async () => {
    try {
      console.log('🔮 Sending end-of-day insight...');
      // Save one final snapshot of the day
      const rate = await getGoldRateINR();
      addPriceSnapshot(rate);

      const insight = generateInsight();
      bot.sendMessage(config.chatId, insight.message, { parse_mode: 'Markdown' });
    } catch (err) {
      console.error('Insight error:', err.message);
    }
  });

  return bot;
}

// ─── Send a one-off message (used by server health check etc.) ────────────
function sendMessage(text) {
  if (bot && config.chatId) {
    return bot.sendMessage(config.chatId, text, { parse_mode: 'Markdown' });
  }
}

// ─── Graceful shutdown (prevents 409 conflict on Render redeploy) ─────────
function shutdown(signal) {
  console.log(`\n🛑 Received ${signal}. Stopping bot...`);
  if (bot) {
    bot.stopPolling()
      .then(() => {
        console.log('✅ Bot polling stopped cleanly.');
        process.exit(0);
      })
      .catch(() => process.exit(0));
  } else {
    process.exit(0);
  }
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

module.exports = { initBot, sendMessage };
