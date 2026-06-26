const puppeteer = require("puppeteer-extra");
const StealthPlugin = require("puppeteer-extra-plugin-stealth");

puppeteer.use(StealthPlugin()); // Enable stealth mode
const fs = require("fs");
const { Telegraf } = require("telegraf");

const bot = new Telegraf(process.env.TELEGRAM_BOT_TOKEN); // Telegram bot token
const { loadChats, saveChats } = require("./chatStorage")

const NITTER_INSTANCE = "https://nitter.poast.org"; // Auto-selects a working Nitter instance
const TWITTER_USERNAME = "";
const LAST_TWEET_FILE = "last_tweet.txt"; // File to store last sent tweet ID
const MAX_RETRIES = 10; // Number of retries if no tweet is found
const CHECK_INTERVAL = 40 * 1000; // Check every 60 seconds

async function getLatestTweet(retries = 0) {
    const browser = await puppeteer.launch({
        headless: true, // Set to false if still blocked
        args: [
            "--no-sandbox",
            "--disable-setuid-sandbox",
            "--disable-blink-features=AutomationControlled",
        ],
    });

    const page = await browser.newPage();

    try {
        console.log(`🔄 Attempt ${retries + 1}: Fetching tweet from ${NITTER_INSTANCE}`);

        // Set a real User-Agent
        await page.setUserAgent(
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        );

        // Disable cache
        await page.setCacheEnabled(false);

        // Visit the Nitter page
        await page.goto(`${NITTER_INSTANCE}/${TWITTER_USERNAME}`, {
            waitUntil: "domcontentloaded",
            timeout: 30000,
        });

        // ✅ Wait for verification page to disappear
        await new Promise((resolve) => setTimeout(resolve, 5000));
        await page.waitForSelector(".timeline-item a", { timeout: 15000 });

        // Extract the first tweet link
        const tweetPath = await page.evaluate(() => {
            const tweets = document.querySelectorAll(".timeline-item");
            for (let tweet of tweets) {
                if (!tweet.querySelector(".pinned")) { // ✅ Skip pinned tweets
                    const link = tweet.querySelector("a[href*='/status/']");
                    return link ? link.getAttribute("href") : null;
                }
            }
            return null;
        });

        if (!tweetPath) {
            console.warn(`⚠️ No tweet found. Retries left: ${MAX_RETRIES - retries - 1}`);

            if (retries < MAX_RETRIES - 1) {
                await browser.close();
                return await getLatestTweet(retries + 1);
            }

            await browser.close();
            return null;
        }

        // Convert to an X.com (Twitter) URL
        const tweetId = tweetPath.split("/status/")[1];
        let twitterUrl = tweetPath.replace(/^\/([^/]+)\/status\//, "https://x.com/$1/status/");

        twitterUrl = twitterUrl.split("#")[0];

        await browser.close();
        return { tweetId, twitterUrl };
    } catch (error) {
        console.error("❌ Error scraping Twitter:", error);
        await browser.close();
        return null;
    }
}

// Function to get the last sent tweet ID from the file
function getLastSentTweet() {
    if (fs.existsSync(LAST_TWEET_FILE)) {
        return fs.readFileSync(LAST_TWEET_FILE, "utf8").trim();
    }
    return null;
}

// Function to save the last sent tweet ID to the file
function saveLastSentTweet(tweetId) {
    fs.writeFileSync(LAST_TWEET_FILE, tweetId, "utf8");
}

// Function to automatically check for new tweets and send to Telegram
async function checkForNewTweets() {
    console.log("🔍 Checking for new tweets...");

    const latestTweet = await getLatestTweet();
    if (!latestTweet) {
        console.log("⚠️ No new tweet found.");
        return;
    }

    const lastSentTweetId = getLastSentTweet();
    if (latestTweet.tweetId === lastSentTweetId) {
        console.log("✅ No new tweets.");
        return;
    }

    console.log("🚀 New tweet detected! Sending to all groups...");

    let chatIds = loadChats();
    let updatedChatIds = [];

    for (const chatId of chatIds) {
        try {
            await bot.telegram.sendMessage(chatId, `🔗 New Tweet: ${latestTweet.twitterUrl}`);
            updatedChatIds.push(chatId); // ✅ Keep valid chat IDs
        } catch (error) {
            if (error.response && error.response.error_code === 403) {
                console.warn(`❌ Bot was removed from group ${chatId}. Removing from list.`);
            } else {
                console.error(`⚠️ Error sending message to ${chatId}:`, error);
                updatedChatIds.push(chatId); // ✅ Keep chat if it's another error
            }
        }
    }

    // ✅ Save updated chat list, removing groups that kicked the bot
    saveChats(updatedChatIds);

    // ✅ Update the last sent tweet ID
    saveLastSentTweet(latestTweet.tweetId);
}

// 🔄 Start periodic tweet checking
setInterval(checkForNewTweets, CHECK_INTERVAL);

// Start the bot
bot.start((ctx) => ctx.reply("Welcome! Please add me as an admin in a group to receive automatic tweet updates."));

module.exports = { getLatestTweet, getLastSentTweet, saveLastSentTweet };
