const fs = require("fs");
const path = require("path");

const CHAT_FILE = path.join(__dirname, "../data/chats.json");

// Function to load chat IDs from the file safely
function loadChats() {
    try {
        if (!fs.existsSync(CHAT_FILE)) return [];
        
        const data = fs.readFileSync(CHAT_FILE, "utf8");
        return data ? JSON.parse(data) : []; // Handle empty file
    } catch (error) {
        console.error("⚠️ Error reading chats.json. Resetting file.", error);
        fs.writeFileSync(CHAT_FILE, JSON.stringify([]), "utf8"); // Reset file
        return [];
    }
}

// Function to save chat IDs to the file
function saveChats(chatIds) {
    fs.writeFileSync(CHAT_FILE, JSON.stringify(chatIds, null, 2), "utf8");
}

module.exports = { loadChats, saveChats };
