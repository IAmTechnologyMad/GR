const config = require('./src/config');
const { initBot } = require('./src/bot');
const { startServer } = require('./server');

// ─── Validate config ─────────────────────────────────────────────────────
if (!config.botToken) {
  console.error('❌ TELEGRAM_BOT_TOKEN is not set! Check your .env file.');
  process.exit(1);
}
if (!config.chatId) {
  console.error('❌ TELEGRAM_CHAT_ID is not set! Check your .env file.');
  process.exit(1);
}

// ─── Start everything ────────────────────────────────────────────────────
console.log('');
console.log('🪙 ═══════════════════════════════════════');
console.log('   GOLD TRACKER BOT');
console.log('   ─────────────────────────────────');
console.log(`   Investment: ${config.investment.quantityGrams}g @ ₹${config.investment.buyPricePerGram}/g`);
console.log(`   Total Cost: ₹${config.investment.totalCost}`);
console.log('🪙 ═══════════════════════════════════════');
console.log('');

// Start Express server (for Render health check & keep-alive)
startServer();

// Start Telegram bot
initBot();

console.log('');
console.log('✅ All systems go! Bot is running.');
console.log('');
