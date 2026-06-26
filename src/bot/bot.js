const { Telegraf } = require("telegraf");
const { getLatestTweet } = require("../service/scraper");
const { loadChats, saveChats } = require("../service/chatStorage");

const bot = new Telegraf(process.env.TELEGRAM_BOT_TOKEN);

// Add new group chat ID if it's not already stored
bot.on("new_chat_members", (ctx) => {
    const chatId = ctx.chat.id;
    let chats = loadChats();

    if (!chats.includes(chatId)) {
        chats.push(chatId);
        saveChats(chats);
        ctx.reply("✅ This group is now registered for tweet updates!");
    }
});

// Command to get the latest tweet in any group
bot.command("latest", async (ctx) => {
    try {
        const tweet = await getLatestTweet(); // 🚀 Fetch a fresh tweet
        if (!tweet) {
            ctx.reply("⚠️ No latest tweet found.");
            return;
        }
        ctx.reply(`🔗 Latest Tweet: ${tweet.twitterUrl}`);
    } catch (error) {
        console.error(error);
        ctx.reply("❌ Failed to fetch tweets.");
    }
});

module.exports = { bot };
