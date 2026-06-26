require("dotenv").config();
const { bot } = require("./src/bot/bot");

bot.launch();
console.log("🚀 Telegram bot is running!");

// Graceful shutdown
global.process.once("SIGINT", () => bot.stop("SIGINT"));
global.process.once("SIGTERM", () => bot.stop("SIGTERM"));