"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.startAdminBot = startAdminBot;
const node_telegram_bot_api_1 = __importDefault(require("node-telegram-bot-api"));
const config_1 = require("./config");
const storage_1 = require("./storage");
const userbot_1 = require("./userbot");
const subbot_runner_1 = require("./subbot-runner");
function startAdminBot() {
    const cfg = (0, config_1.getConfig)();
    const bot = new node_telegram_bot_api_1.default(cfg.BOT_TOKEN, { polling: true });
    const ADMIN = cfg.ADMIN_ID;
    // State machine for multi-step inputs
    const state = {};
    const setState = (id, step, data) => { state[id] = { step, data }; };
    const getState = (id) => state[id];
    const clearState = (id) => { delete state[id]; };
    function isAdmin(id) { return id === ADMIN; }
    function isBotAdmin(id) {
        const data = (0, storage_1.loadData)();
        const b = data.bots.find((b) => b.adminId === id);
        return b ? b.id : null;
    }
    // ─── /start ───────────────────────────────────────────────────────────────
    bot.onText(/\/start/, (msg) => {
        const uid = msg.from.id;
        clearState(uid);
        if (isAdmin(uid)) {
            sendSuperMenu(msg.chat.id);
        }
        else {
            const botId = isBotAdmin(uid);
            if (botId !== null)
                sendBotAdminMenu(msg.chat.id, botId);
            else
                bot.sendMessage(msg.chat.id, "❌ You are not authorized.");
        }
    });
    // ─── /setup ───────────────────────────────────────────────────────────────
    bot.onText(/\/setup/, async (msg) => {
        if (!isAdmin(msg.from.id))
            return;
        const reply = await (0, userbot_1.startSetup)(msg.from.id);
        setState(msg.from.id, "setup");
        bot.sendMessage(msg.chat.id, reply, { parse_mode: "Markdown" });
    });
    // ─── MENUS ────────────────────────────────────────────────────────────────
    function sendSuperMenu(chatId) {
        bot.sendMessage(chatId, "⚙️ *Admin Control Bot*\n\nSelect an option:", {
            parse_mode: "Markdown",
            reply_markup: {
                inline_keyboard: [
                    [{ text: "👤 Admins", callback_data: "menu_admins" }, { text: "💼 Accounts", callback_data: "menu_accounts" }],
                    [{ text: "🤖 Bots", callback_data: "menu_bots" }, { text: "🔑 Get Key User", callback_data: "menu_keyuser" }],
                    [{ text: "🚫 Banned Users", callback_data: "menu_banned" }],
                    [{ text: "🔄 Reset Service", callback_data: "menu_reset" }],
                    [{ text: "⏰ Time Control", callback_data: "menu_time" }],
                    [{ text: "📢 Broadcast", callback_data: "menu_broadcast" }, { text: "📣 Admin Broadcast", callback_data: "menu_adminbroadcast" }],
                    [{ text: "🌐 Language", callback_data: "menu_language" }],
                ],
            },
        });
    }
    function sendBotAdminMenu(chatId, botId) {
        const d = (0, storage_1.loadData)();
        const b = d.bots.find((b) => b.id === botId);
        const label = b?.label || `Bot ${b?.num}`;
        bot.sendMessage(chatId, `⚙️ *Admin Control Bot*\n\nYou are admin of: *${label}*\n\nSelect an option:`, {
            parse_mode: "Markdown",
            reply_markup: {
                inline_keyboard: [
                    [{ text: "💼 Accounts", callback_data: `botadmin_accounts_${botId}` }],
                    [{ text: "🚫 Banned Users", callback_data: `botadmin_banned_${botId}` }],
                    [{ text: "📢 Broadcast", callback_data: `botadmin_broadcast_${botId}` }],
                    [{ text: "🌐 Language", callback_data: "menu_language" }],
                ],
            },
        });
    }
    // ─── CALLBACKS ────────────────────────────────────────────────────────────
    bot.on("callback_query", async (q) => {
        const chatId = q.message.chat.id;
        const msgId = q.message.message_id;
        const uid = q.from.id;
        const d = q.data || "";
        bot.answerCallbackQuery(q.id);
        if (!isAdmin(uid) && isBotAdmin(uid) === null)
            return;
        // Back
        if (d === "back_main") {
            clearState(uid);
            isAdmin(uid) ? sendSuperMenu(chatId) : sendBotAdminMenu(chatId, isBotAdmin(uid));
            return;
        }
        const backBot = d.match(/^back_botadmin_(\d+)$/);
        if (backBot) {
            clearState(uid);
            sendBotAdminMenu(chatId, +backBot[1]);
            return;
        }
        // Main menu items (super admin)
        if (d === "menu_admins" && isAdmin(uid)) {
            showAdminsMenu(chatId, msgId);
            return;
        }
        if (d === "menu_bots" && isAdmin(uid)) {
            showBotsMenu(chatId, msgId);
            return;
        }
        if (d === "menu_keyuser" && isAdmin(uid)) {
            showKeyUserMenu(chatId, msgId);
            return;
        }
        if (d === "menu_accounts" && isAdmin(uid)) {
            showAccountsMenu(chatId);
            return;
        }
        if (d === "menu_banned" && isAdmin(uid)) {
            showBannedMenu(chatId);
            return;
        }
        if (d === "menu_time" && isAdmin(uid)) {
            showTimeMenu(chatId);
            return;
        }
        if (d === "menu_language") {
            showLanguageMenu(chatId);
            return;
        }
        if (d === "menu_broadcast" || d.match(/^botadmin_broadcast_/)) {
            const m = d.match(/^botadmin_broadcast_(\d+)$/);
            setState(uid, "broadcast", { botId: m ? +m[1] : undefined });
            bot.sendMessage(chatId, "📢 *BROADCAST*\n\nSend your message:", { parse_mode: "Markdown", reply_markup: { inline_keyboard: [[{ text: "⬅️ Back", callback_data: "back_main" }]] } });
            return;
        }
        if (d === "menu_adminbroadcast" && isAdmin(uid)) {
            setState(uid, "adminbroadcast");
            bot.sendMessage(chatId, "📣 Send your message for all admins:", { reply_markup: { inline_keyboard: [[{ text: "⬅️ Back", callback_data: "back_main" }]] } });
            return;
        }
        if (d === "menu_reset" && isAdmin(uid)) {
            bot.editMessageText("🔄 *Reset Service*\n\nAre you sure?", { chat_id: chatId, message_id: msgId, parse_mode: "Markdown", reply_markup: { inline_keyboard: [[{ text: "✅ Yes", callback_data: "reset_yes" }, { text: "❌ No", callback_data: "back_main" }]] } });
            return;
        }
        if (d === "reset_yes" && isAdmin(uid)) {
            (0, storage_1.updateData)((dd) => ({ ...dd, accounts: [], bannedUsers: [] }));
            bot.sendMessage(chatId, "✅ Service reset done.");
            sendSuperMenu(chatId);
            return;
        }
        // Bot admin shortcuts
        const baAccounts = d.match(/^botadmin_accounts_(\d+)$/);
        if (baAccounts) {
            showAccountsMenu(chatId, +baAccounts[1]);
            return;
        }
        const baBanned = d.match(/^botadmin_banned_(\d+)$/);
        if (baBanned) {
            showBannedMenu(chatId, +baBanned[1]);
            return;
        }
        // ── ADMINS ──
        if (d === "admins_add") {
            setState(uid, "admins_add");
            bot.sendMessage(chatId, "👤 Send the Telegram ID of the new admin:", { reply_markup: { inline_keyboard: [[{ text: "⬅️ Back", callback_data: "menu_admins" }]] } });
            return;
        }
        if (d === "admins_delete") {
            setState(uid, "admins_delete");
            bot.sendMessage(chatId, "👤 Send the ID to remove:", { reply_markup: { inline_keyboard: [[{ text: "⬅️ Back", callback_data: "menu_admins" }]] } });
            return;
        }
        if (d === "admins_edit") {
            setState(uid, "admins_edit");
            bot.sendMessage(chatId, "✏️ Send: `old_id:new_id`", { parse_mode: "Markdown", reply_markup: { inline_keyboard: [[{ text: "⬅️ Back", callback_data: "menu_admins" }]] } });
            return;
        }
        if (d === "admins_viewall") {
            const dd = (0, storage_1.loadData)();
            const list = dd.admins.length ? dd.admins.map((a, i) => `${i + 1}. ${a.name} (${a.id})`).join("\n") : "No admins yet.";
            bot.sendMessage(chatId, `👤 *ADMINS*\n\n${list}`, { parse_mode: "Markdown", reply_markup: { inline_keyboard: [[{ text: "⬅️ Back", callback_data: "menu_admins" }]] } });
            return;
        }
        // ── BOTS ──
        if (d === "bots_viewall") {
            const dd = (0, storage_1.loadData)();
            const list = dd.bots.length ? dd.bots.map((b) => `*${b.label}*\nToken: \`${b.token}\`\nAdmin: ${b.adminId}`).join("\n\n") : "No bots yet.";
            bot.sendMessage(chatId, `🤖 *ALL BOTS*\n\n${list}`, { parse_mode: "Markdown", reply_markup: { inline_keyboard: [[{ text: "⬅️ Back", callback_data: "menu_bots" }]] } });
            return;
        }
        if (d === "bots_add") {
            setState(uid, "bots_add_token");
            bot.sendMessage(chatId, "🤖 *ADD BOT*\n\nStep 1: Send bot token:", { parse_mode: "Markdown", reply_markup: { inline_keyboard: [[{ text: "⬅️ Back", callback_data: "menu_bots" }]] } });
            return;
        }
        if (d === "bots_delete") {
            setState(uid, "bots_delete");
            bot.sendMessage(chatId, "Send bot number to delete:", { reply_markup: { inline_keyboard: [[{ text: "⬅️ Back", callback_data: "menu_bots" }]] } });
            return;
        }
        if (d === "bots_editadmin") {
            setState(uid, "bots_editadmin");
            bot.sendMessage(chatId, "Send: `bot_num:new_admin_id`", { parse_mode: "Markdown", reply_markup: { inline_keyboard: [[{ text: "⬅️ Back", callback_data: "menu_bots" }]] } });
            return;
        }
        if (d === "bots_changenum") {
            setState(uid, "bots_changenum");
            bot.sendMessage(chatId, "Send: `old_num:new_num`", { parse_mode: "Markdown", reply_markup: { inline_keyboard: [[{ text: "⬅️ Back", callback_data: "menu_bots" }]] } });
            return;
        }
        // ── KEY USER ──
        if (d === "keyuser_add") {
            setState(uid, "keyuser_add");
            bot.sendMessage(chatId, "🔑 Send admin ID to receive keys:", { reply_markup: { inline_keyboard: [[{ text: "⬅️ Back", callback_data: "menu_keyuser" }]] } });
            return;
        }
        if (d === "keyuser_delete") {
            setState(uid, "keyuser_delete");
            bot.sendMessage(chatId, "Send admin ID to remove:", { reply_markup: { inline_keyboard: [[{ text: "⬅️ Back", callback_data: "menu_keyuser" }]] } });
            return;
        }
        if (d === "keyuser_viewall") {
            const dd = (0, storage_1.loadData)();
            const list = dd.keyReceivers.length ? dd.keyReceivers.map((k, i) => `${i + 1}. ${k.name} (${k.adminId})`).join("\n") : "None yet.";
            bot.sendMessage(chatId, `🔑 *KEY RECEIVERS*\n\n${list}`, { parse_mode: "Markdown", reply_markup: { inline_keyboard: [[{ text: "⬅️ Back", callback_data: "menu_keyuser" }]] } });
            return;
        }
        // ── ACCOUNTS ──
        const accMatch = d.match(/^accounts_(addprivate|addpublic|delete|edit|viewall|logout)(?:_(\d+))?$/);
        if (accMatch) {
            handleAccountsCallback(chatId, uid, accMatch[1], accMatch[2] ? +accMatch[2] : undefined);
            return;
        }
        const addTime = d.match(/^acc_(addtime|reducetime)_(\d+)$/);
        if (addTime) {
            setState(uid, `acc_${addTime[1]}`, { botId: +addTime[2] });
            bot.sendMessage(chatId, `Send: \`username:duration\`\nExample: \`MG:2h\``, { parse_mode: "Markdown", reply_markup: { inline_keyboard: [[{ text: "⬅️ Back", callback_data: `accounts_viewall_${addTime[2]}` }]] } });
            return;
        }
        // ── BANNED ──
        const banMatch = d.match(/^banned_(add|remove|viewall)(?:_(\d+))?$/);
        if (banMatch) {
            handleBannedCallback(chatId, uid, banMatch[1], banMatch[2] ? +banMatch[2] : undefined);
            return;
        }
        // ── TIME ──
        if (d === "time_toggle") {
            (0, storage_1.updateData)((dd) => ({ ...dd, timeControl: { ...dd.timeControl, enabled: !dd.timeControl.enabled } }));
            showTimeMenu(chatId);
            return;
        }
        if (d === "time_setstarthour") {
            setState(uid, "time_start");
            bot.sendMessage(chatId, "Send start hour (0-23):");
            return;
        }
        if (d === "time_setendhour") {
            setState(uid, "time_end");
            bot.sendMessage(chatId, "Send end hour (1-24):");
            return;
        }
        // ── LANGUAGE ──
        if (d === "lang_en" || d === "lang_sq") {
            (0, storage_1.updateData)((dd) => ({ ...dd, language: d === "lang_en" ? "en" : "sq" }));
            bot.sendMessage(chatId, `✅ Language: ${d === "lang_en" ? "🇬🇧 English" : "🇦🇱 Albanian"}`);
            return;
        }
    });
    // ─── MESSAGE HANDLER ──────────────────────────────────────────────────────
    bot.on("message", async (msg) => {
        if (!msg.text || msg.text.startsWith("/"))
            return;
        const uid = msg.from.id;
        const chatId = msg.chat.id;
        const text = msg.text.trim();
        if (!isAdmin(uid) && isBotAdmin(uid) === null)
            return;
        // Setup flow
        if (state[uid]?.step === "setup" || (0, userbot_1.isInSetup)(uid)) {
            const result = await (0, userbot_1.processSetup)(uid, text);
            if (!result.done) {
                bot.sendMessage(chatId, result.msg, { parse_mode: "Markdown" });
            }
            else {
                clearState(uid);
                bot.sendMessage(chatId, result.msg);
                sendSuperMenu(chatId);
            }
            return;
        }
        const s = getState(uid);
        if (!s)
            return;
        const { step, data: sd } = s;
        // Broadcast
        if (step === "broadcast") {
            clearState(uid);
            bot.sendMessage(chatId, `✅ Broadcast sent: "${text}"`);
            return;
        }
        if (step === "adminbroadcast") {
            clearState(uid);
            const dd = (0, storage_1.loadData)();
            dd.admins.forEach((a) => bot.sendMessage(a.id, `📣 Admin Broadcast:\n\n${text}`).catch(() => { }));
            bot.sendMessage(chatId, `✅ Sent to ${dd.admins.length} admin(s).`);
            return;
        }
        // Admins
        if (step === "admins_add") {
            clearState(uid);
            const id = +text;
            if (isNaN(id)) {
                bot.sendMessage(chatId, "❌ Invalid ID.");
                return;
            }
            (0, storage_1.updateData)((dd) => dd.admins.find((a) => a.id === id) ? dd : { ...dd, admins: [...dd.admins, { id, name: `Admin ${id}`, addedAt: new Date().toISOString() }] });
            bot.sendMessage(chatId, `✅ Admin ${id} added.`);
            showAdminsMenu(chatId);
            return;
        }
        if (step === "admins_delete") {
            clearState(uid);
            (0, storage_1.updateData)((dd) => ({ ...dd, admins: dd.admins.filter((a) => a.id !== +text) }));
            bot.sendMessage(chatId, `✅ Removed.`);
            showAdminsMenu(chatId);
            return;
        }
        if (step === "admins_edit") {
            clearState(uid);
            const [o, n] = text.split(":").map(Number);
            (0, storage_1.updateData)((dd) => ({ ...dd, admins: dd.admins.map((a) => a.id === o ? { ...a, id: n } : a) }));
            bot.sendMessage(chatId, `✅ Updated ${o} → ${n}.`);
            showAdminsMenu(chatId);
            return;
        }
        // Bots
        if (step === "bots_add_token") {
            setState(uid, "bots_add_adminid", { token: text });
            bot.sendMessage(chatId, "🤖 Step 2: Send admin Telegram ID for this bot:");
            return;
        }
        if (step === "bots_add_adminid") {
            clearState(uid);
            const adminId = +text;
            const token = sd?.token;
            let newBotId;
            (0, storage_1.updateData)((dd) => { const num = dd.bots.length + 1; newBotId = Date.now(); return { ...dd, bots: [...dd.bots, { id: newBotId, token, adminId, num, label: `Bot ${num}`, addedAt: new Date().toISOString() }] }; });
            bot.sendMessage(chatId, `✅ Bot added! Admin ID: ${adminId}\n\nStarting bot...`);
            setTimeout(() => (0, subbot_runner_1.startSubBotById)(newBotId), 1000);
            showBotsMenu(chatId);
            return;
        }
        if (step === "bots_delete") {
            clearState(uid);
            const num = +text;
            const dd = (0, storage_1.loadData)();
            const b = dd.bots.find((b) => b.num === num);
            if (b)
                (0, subbot_runner_1.stopSubBotById)(b.id);
            (0, storage_1.updateData)((dd) => ({ ...dd, bots: dd.bots.filter((b) => b.num !== num) }));
            bot.sendMessage(chatId, `✅ Bot ${num} deleted.`);
            showBotsMenu(chatId);
            return;
        }
        if (step === "bots_editadmin") {
            clearState(uid);
            const [num, aid] = text.split(":").map(Number);
            (0, storage_1.updateData)((dd) => ({ ...dd, bots: dd.bots.map((b) => b.num === num ? { ...b, adminId: aid } : b) }));
            bot.sendMessage(chatId, `✅ Bot ${num} admin → ${aid}.`);
            showBotsMenu(chatId);
            return;
        }
        if (step === "bots_changenum") {
            clearState(uid);
            const [o, n] = text.split(":").map(Number);
            (0, storage_1.updateData)((dd) => ({ ...dd, bots: dd.bots.map((b) => b.num === o ? { ...b, num: n, label: `Bot ${n}` } : b) }));
            bot.sendMessage(chatId, `✅ Bot ${o} → Bot ${n}.`);
            showBotsMenu(chatId);
            return;
        }
        // Key receivers
        if (step === "keyuser_add") {
            clearState(uid);
            const id = +text;
            (0, storage_1.updateData)((dd) => dd.keyReceivers.find((k) => k.adminId === id) ? dd : { ...dd, keyReceivers: [...dd.keyReceivers, { adminId: id, name: `Admin ${id}`, addedAt: new Date().toISOString() }] });
            bot.sendMessage(chatId, `✅ Added ${id}.`);
            showKeyUserMenu(chatId);
            return;
        }
        if (step === "keyuser_delete") {
            clearState(uid);
            (0, storage_1.updateData)((dd) => ({ ...dd, keyReceivers: dd.keyReceivers.filter((k) => k.adminId !== +text) }));
            bot.sendMessage(chatId, `✅ Removed.`);
            showKeyUserMenu(chatId);
            return;
        }
        // Accounts
        if (step === "accounts_add_private" || step === "accounts_add_public") {
            const parts = text.split(":");
            if (parts.length !== 3) {
                bot.sendMessage(chatId, "❌ Format: username:password:duration");
                return;
            }
            const [username, password, durStr] = parts;
            const durationMs = parseDuration(durStr);
            if (durationMs === null) {
                bot.sendMessage(chatId, "❌ Invalid duration. Use: 30min, 5h, 15day, 2month, perm");
                return;
            }
            const type = step === "accounts_add_private" ? "private" : "public";
            const botId = sd?.botId;
            clearState(uid);
            (0, storage_1.updateData)((dd) => ({ ...dd, accounts: [...dd.accounts, { id: Date.now(), username, password, type, durationMs, botId: botId, addedAt: new Date().toISOString() }] }));
            bot.sendMessage(chatId, `✅ ${type} account added!\n\`${username}\` | ${durStr}`, { parse_mode: "Markdown" });
            if (botId !== undefined)
                showAccountsMenu(chatId, botId);
            else
                showAccountsMenu(chatId);
            return;
        }
        if (step === "accounts_delete") {
            const parts = text.split(":");
            if (parts.length !== 3) {
                bot.sendMessage(chatId, "❌ Format: bot_num:username:password");
                return;
            }
            const [numStr, username, password] = parts;
            const botId = sd?.botId;
            clearState(uid);
            const dd = (0, storage_1.loadData)();
            const b = dd.bots.find((b) => b.num === +numStr);
            if (!b) {
                bot.sendMessage(chatId, `❌ Bot ${numStr} not found.`);
                return;
            }
            (0, storage_1.updateData)((dd) => ({ ...dd, accounts: dd.accounts.filter((a) => !(a.username === username && a.password === password && a.botId === b.id)) }));
            bot.sendMessage(chatId, `✅ Account ${username} deleted.`);
            if (botId !== undefined)
                showAccountsMenu(chatId, botId);
            else
                showAccountsMenu(chatId);
            return;
        }
        if (step === "accounts_edit") {
            const parts = text.split(":");
            if (parts.length !== 4) {
                bot.sendMessage(chatId, "❌ Format: bot_num:old_user:new_user:new_pass");
                return;
            }
            const [numStr, oldU, newU, newP] = parts;
            const botId = sd?.botId;
            clearState(uid);
            const dd = (0, storage_1.loadData)();
            const b = dd.bots.find((b) => b.num === +numStr);
            if (!b) {
                bot.sendMessage(chatId, `❌ Bot ${numStr} not found.`);
                return;
            }
            (0, storage_1.updateData)((dd) => ({ ...dd, accounts: dd.accounts.map((a) => a.username === oldU && a.botId === b.id ? { ...a, username: newU, password: newP } : a) }));
            bot.sendMessage(chatId, `✅ ${oldU} → ${newU}`);
            if (botId !== undefined)
                showAccountsMenu(chatId, botId);
            else
                showAccountsMenu(chatId);
            return;
        }
        if (step === "accounts_logout") {
            const parts = text.split(":");
            if (parts.length !== 2) {
                bot.sendMessage(chatId, "❌ Format: username:password");
                return;
            }
            const [username, password] = parts;
            const botId = sd?.botId;
            clearState(uid);
            (0, storage_1.updateData)((dd) => ({ ...dd, accounts: dd.accounts.filter((a) => !(a.username === username && a.password === password)) }));
            bot.sendMessage(chatId, `✅ Account ${username} logged out.`);
            if (botId !== undefined)
                showAccountsMenu(chatId, botId);
            else
                showAccountsMenu(chatId);
            return;
        }
        if (step === "acc_addtime" || step === "acc_reducetime") {
            const parts = text.split(":");
            if (parts.length !== 2) {
                bot.sendMessage(chatId, "❌ Format: username:duration");
                return;
            }
            const [username, durStr] = parts;
            const addMs = parseDuration(durStr);
            if (!addMs || addMs === -1) {
                bot.sendMessage(chatId, "❌ Invalid duration.");
                return;
            }
            const tBotId = sd?.botId;
            clearState(uid);
            (0, storage_1.updateData)((dd) => ({ ...dd, accounts: dd.accounts.map((a) => a.username === username && a.botId === tBotId ? { ...a, durationMs: step === "acc_addtime" ? (a.durationMs === -1 ? -1 : a.durationMs + addMs) : Math.max(0, a.durationMs - addMs) } : a) }));
            bot.sendMessage(chatId, `✅ Time ${step === "acc_addtime" ? "added" : "reduced"}: ${durStr}`);
            return;
        }
        // Banned
        if (step === "banned_add") {
            const parts = text.split(":");
            if (parts.length !== 2) {
                bot.sendMessage(chatId, "❌ Format: bot_num:user_id or all:user_id");
                return;
            }
            const [botPart, userIdStr] = parts;
            const userId2 = +userIdStr;
            if (isNaN(userId2)) {
                bot.sendMessage(chatId, "❌ Invalid user ID.");
                return;
            }
            const botId2 = botPart.toLowerCase() === "all" ? "all" : +botPart;
            clearState(uid);
            (0, storage_1.updateData)((dd) => ({ ...dd, bannedUsers: [...dd.bannedUsers, { userId: userId2, botId: botId2, bannedAt: new Date().toISOString() }] }));
            bot.sendMessage(chatId, `✅ User ${userId2} banned from ${botPart === "all" ? "all bots" : `Bot ${botPart}`}.`);
            return;
        }
        if (step === "banned_remove") {
            const parts = text.split(":");
            if (parts.length !== 2) {
                bot.sendMessage(chatId, "❌ Format: bot_num:user_id or all:user_id");
                return;
            }
            const [botPart, userIdStr] = parts;
            const userId2 = +userIdStr;
            const botId2 = botPart.toLowerCase() === "all" ? "all" : +botPart;
            clearState(uid);
            (0, storage_1.updateData)((dd) => ({ ...dd, bannedUsers: dd.bannedUsers.filter((b) => !(b.userId === userId2 && b.botId === botId2)) }));
            bot.sendMessage(chatId, `✅ User ${userId2} unbanned.`);
            return;
        }
        // Time
        if (step === "time_start") {
            clearState(uid);
            const h = +text;
            if (isNaN(h) || h < 0 || h > 23) {
                bot.sendMessage(chatId, "❌ 0-23");
                return;
            }
            (0, storage_1.updateData)((dd) => ({ ...dd, timeControl: { ...dd.timeControl, startHour: h } }));
            bot.sendMessage(chatId, `✅ Start hour: ${h}:00`);
            showTimeMenu(chatId);
            return;
        }
        if (step === "time_end") {
            clearState(uid);
            const h = +text;
            if (isNaN(h) || h < 1 || h > 24) {
                bot.sendMessage(chatId, "❌ 1-24");
                return;
            }
            (0, storage_1.updateData)((dd) => ({ ...dd, timeControl: { ...dd.timeControl, endHour: h } }));
            bot.sendMessage(chatId, `✅ End hour: ${h}:00`);
            showTimeMenu(chatId);
            return;
        }
    });
    // ─── SUB-MENU HELPERS ─────────────────────────────────────────────────────
    function showAdminsMenu(chatId, msgId) {
        const kb = { inline_keyboard: [[{ text: "➕ Add", callback_data: "admins_add" }, { text: "➖ Delete", callback_data: "admins_delete" }], [{ text: "✏️ Edit", callback_data: "admins_edit" }, { text: "👁 View All", callback_data: "admins_viewall" }], [{ text: "⬅️ Back", callback_data: "back_main" }]] };
        const text = "👤 *ADMINS MANAGEMENT*\n\nSelect action:";
        if (msgId)
            bot.editMessageText(text, { chat_id: chatId, message_id: msgId, parse_mode: "Markdown", reply_markup: kb });
        else
            bot.sendMessage(chatId, text, { parse_mode: "Markdown", reply_markup: kb });
    }
    function showBotsMenu(chatId, msgId) {
        const kb = { inline_keyboard: [[{ text: "👁 View All Tokens", callback_data: "bots_viewall" }], [{ text: "➕ Add Bot", callback_data: "bots_add" }, { text: "➖ Delete Bot", callback_data: "bots_delete" }], [{ text: "✏️ Edit Bot Admin", callback_data: "bots_editadmin" }, { text: "🔄 Change Num", callback_data: "bots_changenum" }], [{ text: "⬅️ Back", callback_data: "back_main" }]] };
        const text = "🤖 *BOTS SETTINGS*\n\nManage bot tokens and admins:";
        if (msgId)
            bot.editMessageText(text, { chat_id: chatId, message_id: msgId, parse_mode: "Markdown", reply_markup: kb });
        else
            bot.sendMessage(chatId, text, { parse_mode: "Markdown", reply_markup: kb });
    }
    function showKeyUserMenu(chatId, msgId) {
        const kb = { inline_keyboard: [[{ text: "➕ Add", callback_data: "keyuser_add" }, { text: "➖ Delete", callback_data: "keyuser_delete" }], [{ text: "👁 View All", callback_data: "keyuser_viewall" }], [{ text: "⬅️ Back", callback_data: "back_main" }]] };
        const text = "🔑 *GET USER KEYS SENT*\n\nAdmins who receive forwarded keys:";
        if (msgId)
            bot.editMessageText(text, { chat_id: chatId, message_id: msgId, parse_mode: "Markdown", reply_markup: kb });
        else
            bot.sendMessage(chatId, text, { parse_mode: "Markdown", reply_markup: kb });
    }
    function showAccountsMenu(chatId, botId) {
        const s = botId !== undefined ? `_${botId}` : "";
        const back = botId !== undefined ? `back_botadmin_${botId}` : "back_main";
        bot.sendMessage(chatId, "💼 *ACCOUNTS LOGIN TO BOTS*\n\nSelect action:", {
            parse_mode: "Markdown",
            reply_markup: {
                inline_keyboard: [
                    [{ text: "👤 Add Private", callback_data: `accounts_addprivate${s}` }, { text: "🌐 Add Public", callback_data: `accounts_addpublic${s}` }],
                    [{ text: "➖ Delete", callback_data: `accounts_delete${s}` }, { text: "✏️ Edit", callback_data: `accounts_edit${s}` }],
                    [{ text: "👁 View All", callback_data: `accounts_viewall${s}` }],
                    [{ text: "🗑 Logout Account", callback_data: `accounts_logout${s}` }],
                    [{ text: "⬅️ Back", callback_data: back }],
                ],
            },
        });
    }
    function handleAccountsCallback(chatId, uid, action, botId) {
        const back = botId !== undefined ? `back_botadmin_${botId}` : "back_main";
        if (action === "viewall") {
            const dd = (0, storage_1.loadData)();
            if (botId === undefined) {
                if (!dd.bots.length) {
                    bot.sendMessage(chatId, "No bots found.", { reply_markup: { inline_keyboard: [[{ text: "⬅️ Back", callback_data: back }]] } });
                    return;
                }
                const kb = [...dd.bots.map((b) => [{ text: b.label, callback_data: `accounts_viewall_${b.id}` }]), [{ text: "⬅️ Back", callback_data: back }]];
                bot.sendMessage(chatId, "💼 Select bot to view accounts:", { reply_markup: { inline_keyboard: kb } });
                return;
            }
            const accs = dd.accounts.filter((a) => a.botId === botId);
            const be = dd.bots.find((b) => b.id === botId);
            const label = be?.label || `Bot ${botId}`;
            const list = accs.length ? accs.map((a) => `${a.username}:${a.password} | ${a.type} | ${formatDuration(a.durationMs, a.addedAt)}`).join("\n") : "No accounts.";
            bot.sendMessage(chatId, `💼 *${label} Accounts (${accs.length} total):*\n\n${list}`, {
                parse_mode: "Markdown",
                reply_markup: { inline_keyboard: [[{ text: "➕ Add Time", callback_data: `acc_addtime_${botId}` }, { text: "➖ Reduce Time", callback_data: `acc_reducetime_${botId}` }], [{ text: "⬅️ Back", callback_data: back }]] },
            });
            return;
        }
        if (action === "addprivate" || action === "addpublic") {
            const type = action === "addprivate" ? "private" : "public";
            setState(uid, `accounts_add_${type}`, { botId });
            bot.sendMessage(chatId, `💼 *ADD ${type.toUpperCase()} ACCOUNT*\n\nFormat: \`username:password:duration\`\nDurations: 30min, 5h, 15day, 2month, perm\nExample: \`MG:pass123:7day\``, { parse_mode: "Markdown", reply_markup: { inline_keyboard: [[{ text: "⬅️ Back", callback_data: back }]] } });
            return;
        }
        if (action === "delete") {
            setState(uid, "accounts_delete", { botId });
            bot.sendMessage(chatId, "💼 *DELETE ACCOUNT*\n\nSend: `bot_num:username:password`", { parse_mode: "Markdown", reply_markup: { inline_keyboard: [[{ text: "⬅️ Back", callback_data: back }]] } });
            return;
        }
        if (action === "edit") {
            setState(uid, "accounts_edit", { botId });
            bot.sendMessage(chatId, "✏️ *EDIT ACCOUNT*\n\nSend: `bot_num:old_user:new_user:new_pass`", { parse_mode: "Markdown", reply_markup: { inline_keyboard: [[{ text: "⬅️ Back", callback_data: back }]] } });
            return;
        }
        if (action === "logout") {
            setState(uid, "accounts_logout", { botId });
            bot.sendMessage(chatId, "🗑 *LOGOUT ACCOUNT*\n\nSend: `username:password`", { parse_mode: "Markdown", reply_markup: { inline_keyboard: [[{ text: "⬅️ Back", callback_data: back }]] } });
            return;
        }
    }
    function showBannedMenu(chatId, botId) {
        const s = botId !== undefined ? `_${botId}` : "";
        const back = botId !== undefined ? `back_botadmin_${botId}` : "back_main";
        bot.sendMessage(chatId, "🚫 *BANNED USERS*\n\nFormat: `bot_num:user_id` or `all:user_id`", {
            parse_mode: "Markdown",
            reply_markup: {
                inline_keyboard: [
                    [{ text: "➕ Ban User", callback_data: `banned_add${s}` }, { text: "➖ Unban", callback_data: `banned_remove${s}` }],
                    [{ text: "👁 View All", callback_data: `banned_viewall${s}` }],
                    [{ text: "⬅️ Back", callback_data: back }],
                ],
            },
        });
    }
    function handleBannedCallback(chatId, uid, action, botId) {
        const back = botId !== undefined ? `back_botadmin_${botId}` : "back_main";
        if (action === "viewall") {
            const dd = (0, storage_1.loadData)();
            const list = dd.bannedUsers.filter((b) => botId === undefined || b.botId === "all" || b.botId === botId).map((b) => `ID: ${b.userId} | Bot: ${b.botId}`).join("\n");
            bot.sendMessage(chatId, list ? `🚫 *BANNED*\n\n${list}` : "No banned users.", { parse_mode: "Markdown", reply_markup: { inline_keyboard: [[{ text: "⬅️ Back", callback_data: back }]] } });
            return;
        }
        if (action === "add") {
            setState(uid, "banned_add", { botId });
            bot.sendMessage(chatId, "🚫 Send: `bot_num:user_id` or `all:user_id`", { parse_mode: "Markdown", reply_markup: { inline_keyboard: [[{ text: "⬅️ Back", callback_data: back }]] } });
            return;
        }
        if (action === "remove") {
            setState(uid, "banned_remove", { botId });
            bot.sendMessage(chatId, "✅ Send: `bot_num:user_id` or `all:user_id`", { parse_mode: "Markdown", reply_markup: { inline_keyboard: [[{ text: "⬅️ Back", callback_data: back }]] } });
            return;
        }
    }
    function showTimeMenu(chatId) {
        const dd = (0, storage_1.loadData)();
        const tc = dd.timeControl;
        bot.sendMessage(chatId, `⏰ *TIME CONTROL*\n\nStatus: ${tc.enabled ? "✅ ON" : "❌ OFF"}\nHours: ${tc.startHour}:00 – ${tc.endHour}:00`, {
            parse_mode: "Markdown",
            reply_markup: {
                inline_keyboard: [
                    [{ text: tc.enabled ? "❌ Disable" : "✅ Enable", callback_data: "time_toggle" }],
                    [{ text: "🕐 Set Start", callback_data: "time_setstarthour" }, { text: "🕐 Set End", callback_data: "time_setendhour" }],
                    [{ text: "⬅️ Back", callback_data: "back_main" }],
                ],
            },
        });
    }
    function showLanguageMenu(chatId) {
        const dd = (0, storage_1.loadData)();
        bot.sendMessage(chatId, `🌐 *LANGUAGE*\n\nCurrent: ${dd.language === "en" ? "🇬🇧 English" : "🇦🇱 Albanian"}`, {
            parse_mode: "Markdown",
            reply_markup: { inline_keyboard: [[{ text: "🇬🇧 English", callback_data: "lang_en" }, { text: "🇦🇱 Albanian", callback_data: "lang_sq" }], [{ text: "⬅️ Back", callback_data: "back_main" }]] },
        });
    }
    bot.on("polling_error", (err) => console.error("[AdminBot] Error:", err.message));
    console.log("✅ Admin bot started.");
    return bot;
}
function parseDuration(str) {
    if (str.toLowerCase() === "perm")
        return -1;
    const m = str.match(/^(\d+)(min|h|day|month)$/i);
    if (!m)
        return null;
    const v = +m[1], u = m[2].toLowerCase();
    if (u === "min")
        return v * 60000;
    if (u === "h")
        return v * 3600000;
    if (u === "day")
        return v * 86400000;
    if (u === "month")
        return v * 30 * 86400000;
    return null;
}
function formatDuration(ms, addedAt) {
    if (ms === -1)
        return "Perm";
    const rem = new Date(addedAt).getTime() + ms - Date.now();
    if (rem <= 0)
        return "Expired";
    const d = Math.floor(rem / 86400000), h = Math.floor((rem % 86400000) / 3600000), m = Math.floor((rem % 3600000) / 60000);
    return [d && `${d}d`, h && `${h}h`, m && `${m}m`].filter(Boolean).join("") || "<1m";
}
