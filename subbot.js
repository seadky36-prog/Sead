"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.startSubBot = startSubBot;
const node_telegram_bot_api_1 = __importDefault(require("node-telegram-bot-api"));
const storage_1 = require("./storage");
const userbot_1 = require("./userbot");
const config_1 = require("./config");
const sessions = {};
function getSession(userId) {
    if (!sessions[userId]) {
        sessions[userId] = { loggedIn: false, awaitingFluorite: false, awaitingLogin: false };
    }
    return sessions[userId];
}
function isBanned(userId, botId) {
    const data = (0, storage_1.loadData)();
    return data.bannedUsers.some((b) => b.userId === userId && (b.botId === "all" || b.botId === botId));
}
function hasAnyAccount(botId) {
    const data = (0, storage_1.loadData)();
    return data.accounts.some((a) => a.botId === botId);
}
function findAccount(username, password, botId) {
    const data = (0, storage_1.loadData)();
    return data.accounts.find((a) => a.username === username && a.password === password && a.botId === botId);
}
function isExpired(account) {
    if (account.durationMs === -1)
        return false;
    return Date.now() > new Date(account.addedAt).getTime() + account.durationMs;
}
function accessDeniedMsg() {
    const owner = (0, config_1.getConfig)().OWNER_USERNAME;
    return `❌ *Access denied*\n\n⚠️ only @${owner}`;
}
function startSubBot(token, botId, botLabel) {
    const bot = new node_telegram_bot_api_1.default(token, { polling: true });
    // Every command/message: check banned first
    function checkBanned(userId, chatId) {
        if (isBanned(userId, botId)) {
            bot.sendMessage(chatId, "🚫 You are banned from this bot.");
            return true;
        }
        return false;
    }
    bot.onText(/\/start/, (msg) => {
        const userId = msg.from.id;
        const chatId = msg.chat.id;
        if (checkBanned(userId, chatId))
            return;
        // Reset session on /start
        sessions[userId] = { loggedIn: false, awaitingFluorite: false, awaitingLogin: false };
        const username = msg.from?.username || msg.from?.first_name || "User";
        bot.sendMessage(chatId, `👋 Welcome, *${username}*\n\n` +
            `⚡ *FLOURITE Reset System*\n\n` +
            `🔐 Status · 🔴 Not Authenticated\n` +
            `▸ /login to get started\n` +
            `▸ /help for all commands\n\n` +
            `💬`, { parse_mode: "Markdown" });
    });
    bot.onText(/\/help/, (msg) => {
        const userId = msg.from.id;
        if (checkBanned(userId, msg.chat.id))
            return;
        bot.sendMessage(msg.chat.id, `⚡ *FLOURITE Reset System — Commands*\n\n` +
            `/start — Welcome screen\n` +
            `/login — Login with your credentials\n` +
            `/fluorite — Submit a reset key request\n` +
            `/status — Check your session status\n` +
            `/logout — Logout`, { parse_mode: "Markdown" });
    });
    bot.onText(/\/status/, (msg) => {
        const userId = msg.from.id;
        if (checkBanned(userId, msg.chat.id))
            return;
        const s = getSession(userId);
        bot.sendMessage(msg.chat.id, s.loggedIn
            ? `🔐 Status · 🟢 Authenticated\n👤 Logged in as: *${s.username}*`
            : `🔐 Status · 🔴 Not Authenticated\n▸ /login to get started`, { parse_mode: "Markdown" });
    });
    bot.onText(/\/logout/, (msg) => {
        const userId = msg.from.id;
        if (checkBanned(userId, msg.chat.id))
            return;
        const s = getSession(userId);
        if (!s.loggedIn) {
            bot.sendMessage(msg.chat.id, "❌ You are not logged in.");
            return;
        }
        sessions[userId] = { loggedIn: false, awaitingFluorite: false, awaitingLogin: false };
        bot.sendMessage(msg.chat.id, "✅ Logged out successfully.");
    });
    bot.onText(/\/login/, (msg) => {
        const userId = msg.from.id;
        const chatId = msg.chat.id;
        if (checkBanned(userId, chatId))
            return;
        const s = getSession(userId);
        s.awaitingLogin = true;
        s.awaitingFluorite = false;
        bot.sendMessage(chatId, `🔐 *LOGIN*\n\nSend your credentials:\n\`username:password\`\n\nExample: \`MG:pass123\``, { parse_mode: "Markdown" });
    });
    bot.onText(/\/fluorite/, async (msg) => {
        const userId = msg.from.id;
        const chatId = msg.chat.id;
        if (checkBanned(userId, chatId))
            return;
        const s = getSession(userId);
        // Must be logged in
        if (!s.loggedIn) {
            bot.sendMessage(chatId, accessDeniedMsg(), { parse_mode: "Markdown" });
            return;
        }
        const ub = (0, userbot_1.getUserbotClient)();
        if (!ub || !ub.connected) {
            bot.sendMessage(chatId, "⚠️ Reset system is temporarily offline. Try again later.");
            return;
        }
        s.awaitingFluorite = true;
        s.awaitingLogin = false;
        bot.sendMessage(chatId, `⚡ *FLOURITE Reset System*\n\n✍️ Send your reset key request:`, { parse_mode: "Markdown" });
    });
    bot.on("message", async (msg) => {
        if (!msg.text || msg.text.startsWith("/"))
            return;
        const userId = msg.from.id;
        const chatId = msg.chat.id;
        const text = msg.text.trim();
        if (checkBanned(userId, chatId))
            return;
        const s = getSession(userId);
        // Handle login input
        if (s.awaitingLogin) {
            s.awaitingLogin = false;
            const parts = text.split(":");
            if (parts.length < 2) {
                bot.sendMessage(chatId, accessDeniedMsg(), { parse_mode: "Markdown" });
                return;
            }
            const [username, ...rest] = parts;
            const password = rest.join(":");
            const account = findAccount(username, password, botId);
            if (!account) {
                bot.sendMessage(chatId, accessDeniedMsg(), { parse_mode: "Markdown" });
                return;
            }
            if (isExpired(account)) {
                bot.sendMessage(chatId, "⏱ Your account has expired. Contact admin.");
                return;
            }
            s.loggedIn = true;
            s.username = username;
            s.accountId = account.id;
            bot.sendMessage(chatId, `✅ *Login Successful*\n\nWelcome, *${username}* 👋\n\n▸ /fluorite to submit a reset key`, { parse_mode: "Markdown" });
            return;
        }
        // Handle fluorite relay
        if (s.awaitingFluorite) {
            s.awaitingFluorite = false;
            bot.sendMessage(chatId, "⏳ Processing your request...");
            try {
                const response = await (0, userbot_1.relayToKeyBot)(text);
                bot.sendMessage(chatId, `⚡ *FLOURITE Reset System*\n\n🔑 Response:\n\n${response}`, { parse_mode: "Markdown" });
            }
            catch {
                bot.sendMessage(chatId, "❌ Failed to get response. Try again later.");
            }
            return;
        }
        // Any other message from non-logged-in user
        if (!s.loggedIn) {
            bot.sendMessage(chatId, accessDeniedMsg(), { parse_mode: "Markdown" });
        }
    });
    bot.on("polling_error", (err) => {
        console.error(`[SubBot ${botLabel}] Error:`, err.message);
    });
    console.log(`✅ SubBot started: ${botLabel}`);
    return bot;
}
