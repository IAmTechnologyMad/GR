require('dotenv').config();

module.exports = {
  // Telegram
  botToken: process.env.TELEGRAM_BOT_TOKEN,
  chatId: process.env.TELEGRAM_CHAT_ID,

  // Server
  port: process.env.PORT || 3000,
  renderUrl: process.env.RENDER_EXTERNAL_URL,

  // Investment details
  investment: {
    quantityGrams: 8.010,
    buyPricePerGram: 12435,
    totalCost: 99604.35, // 8.010 * 12435
  },

  // Paths
  priceHistoryPath: require('path').join(__dirname, '..', 'data', 'price_history.json'),
};
