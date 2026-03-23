const config = require('./config');

function calculatePortfolio(currentPricePerGram) {
  const { quantityGrams, buyPricePerGram, totalCost } = config.investment;

  const currentValue = currentPricePerGram * quantityGrams;
  const pnl = currentValue - totalCost;
  const pnlPercent = (pnl / totalCost) * 100;

  return {
    quantityGrams,
    buyPricePerGram,
    totalCost: Math.round(totalCost * 100) / 100,
    currentPricePerGram: Math.round(currentPricePerGram * 100) / 100,
    currentValue: Math.round(currentValue * 100) / 100,
    pnl: Math.round(pnl * 100) / 100,
    pnlPercent: Math.round(pnlPercent * 100) / 100,
    isProfit: pnl >= 0,
  };
}

function formatPortfolioMessage(portfolio) {
  const emoji = portfolio.isProfit ? '📈' : '📉';
  const pnlSign = portfolio.isProfit ? '+' : '';
  const statusEmoji = portfolio.isProfit ? '✅' : '🔴';

  return `
${emoji} *PORTFOLIO UPDATE*
━━━━━━━━━━━━━━━━━━━━

🪙 *Your Gold Holdings*
   Quantity: \`${portfolio.quantityGrams}g\`
   Buy Price: \`₹${portfolio.buyPricePerGram.toLocaleString('en-IN')}/g\`
   Total Invested: \`₹${portfolio.totalCost.toLocaleString('en-IN')}\`

💰 *Current Valuation*
   Live Rate: \`₹${portfolio.currentPricePerGram.toLocaleString('en-IN')}/g\`
   Current Value: \`₹${portfolio.currentValue.toLocaleString('en-IN')}\`

${statusEmoji} *Profit / Loss*
   P&L: \`${pnlSign}₹${Math.abs(portfolio.pnl).toLocaleString('en-IN')}\`
   Change: \`${pnlSign}${portfolio.pnlPercent}%\`

━━━━━━━━━━━━━━━━━━━━`;
}

module.exports = { calculatePortfolio, formatPortfolioMessage };
