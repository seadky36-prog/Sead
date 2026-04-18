"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.getUserbotClient = getUserbotClient;
exports.initUserbot = initUserbot;
exports.disconnectUserbot = disconnectUserbot;
exports.relayToKeyBot = relayToKeyBot;
exports.startSetup = startSetup;
exports.processSetup = processSetup;
exports.isInSetup = isInSetup;
const telegram_1 = require("telegram");
const sessions_1 = require("telegram/sessions");
const events_1 = require("telegram/events");
const telegram_2 = require("telegram");
const config_1 = require("./config");
const storage_1 = require("./storage");
let client = null;
let pendingResolvers = [];
function getUserbotClient() {
    return client;
}
async function initUserbot() {
    const data = (0, storage_1.loadData)();
    const cfg = (0, config_1.getConfig)();
    const session = data.userbotConfig?.session || "";
    if (!session) {
        console.warn("⚠️  No userbot session. Admin must send /setup.");
        return false;
    }
    try {
        client = new telegram_1.TelegramClient(new sessions_1.StringSession(session), cfg.API_ID, cfg.API_HASH, {
            connectionRetries: 5,
        });
        await client.connect();
        client.addEventHandler((event) => {
            const text = event.message?.message || "";
            if (pendingResolvers.length > 0) {
                const resolve = pendingResolvers.shift();
                resolve(text);
            }
        }, new events_1.NewMessage({ fromUsers: [cfg.KEY_BOT_USERNAME], incoming: true }));
        console.log("✅ Userbot connected.");
        return true;
    }
    catch (err) {
        console.error("❌ Userbot error:", err);
        client = null;
        return false;
    }
}
async function disconnectUserbot() {
    if (client) {
        await client.disconnect();
        client = null;
    }
}
async function relayToKeyBot(userMessage) {
    if (!client || !client.connected) {
        return "❌ Sistemi nuk është i lidhur. Admini duhet të bëjë /setup.";
    }
    const cfg = (0, config_1.getConfig)();
    return new Promise(async (resolve) => {
        const timer = setTimeout(() => {
            const i = pendingResolvers.indexOf(resolve);
            if (i !== -1)
                pendingResolvers.splice(i, 1);
            resolve("⏱ Timeout: Nuk erdhi përgjigje brenda 30 sekondave.");
        }, 30000);
        pendingResolvers.push((text) => {
            clearTimeout(timer);
            resolve(text);
        });
        try {
            await client.sendMessage(cfg.KEY_BOT_USERNAME, { message: userMessage });
        }
        catch (err) {
            clearTimeout(timer);
            const i = pendingResolvers.indexOf(resolve);
            if (i !== -1)
                pendingResolvers.splice(i, 1);
            resolve(`❌ Dërgimi dështoi: ${err}`);
        }
    });
}
const setupStates = {};
async function startSetup(adminId) {
    const cfg = (0, config_1.getConfig)();
    try {
        const tempClient = new telegram_1.TelegramClient(new sessions_1.StringSession(""), cfg.API_ID, cfg.API_HASH, {
            connectionRetries: 3,
        });
        await tempClient.connect();
        setupStates[adminId] = { step: "phone", tempClient };
        return "📱 Dërgo **numrin tënd të telefonit** (p.sh. +355691234567):";
    }
    catch (err) {
        return `❌ Lidhja dështoi: ${err}`;
    }
}
async function processSetup(adminId, text) {
    const state = setupStates[adminId];
    if (!state)
        return { done: false, msg: "Nuk ka setup aktiv. Dërgo /setup." };
    const cfg = (0, config_1.getConfig)();
    if (state.step === "phone") {
        state.phone = text.trim();
        try {
            const result = await state.tempClient.invoke(new telegram_2.Api.auth.SendCode({
                phoneNumber: state.phone,
                apiId: cfg.API_ID,
                apiHash: cfg.API_HASH,
                settings: new telegram_2.Api.CodeSettings({}),
            }));
            state.phoneCodeHash = result.phoneCodeHash;
            state.step = "code";
            return { done: false, msg: "📲 Kodi u dërgua! Shkruaj **kodin** që erdhi në Telegram:" };
        }
        catch (err) {
            delete setupStates[adminId];
            return { done: false, msg: `❌ Gabim: ${err}` };
        }
    }
    if (state.step === "code") {
        try {
            await state.tempClient.invoke(new telegram_2.Api.auth.SignIn({
                phoneNumber: state.phone,
                phoneCodeHash: state.phoneCodeHash,
                phoneCode: text.trim(),
            }));
            return await finishSetup(adminId);
        }
        catch (err) {
            if (err.message?.includes("SESSION_PASSWORD_NEEDED")) {
                state.step = "password";
                return { done: false, msg: "🔐 Llogaria ka 2FA. Dërgo **passwordin** tënd:" };
            }
            delete setupStates[adminId];
            return { done: false, msg: `❌ Kodi gabim: ${err}` };
        }
    }
    if (state.step === "password") {
        try {
            const { computeCheck } = await Promise.resolve().then(() => __importStar(require("telegram/Password")));
            const pwdInfo = await state.tempClient.invoke(new telegram_2.Api.account.GetPassword());
            const check = await computeCheck(pwdInfo, text.trim());
            await state.tempClient.invoke(new telegram_2.Api.auth.CheckPassword({ password: check }));
            return await finishSetup(adminId);
        }
        catch (err) {
            delete setupStates[adminId];
            return { done: false, msg: `❌ Password gabim: ${err}` };
        }
    }
    return { done: false, msg: "Hap i panjohur." };
}
async function finishSetup(adminId) {
    const state = setupStates[adminId];
    if (!state?.tempClient)
        return { done: false, msg: "❌ Gabim i brendshëm." };
    const sessionStr = state.tempClient.session.save();
    await state.tempClient.disconnect();
    delete setupStates[adminId];
    const data = (0, storage_1.loadData)();
    const cfg = (0, config_1.getConfig)();
    data.userbotConfig = { apiId: cfg.API_ID, apiHash: cfg.API_HASH, session: sessionStr };
    (0, storage_1.saveData)(data);
    await initUserbot();
    return { done: true, msg: "✅ Userbot u lidh me sukses! Tani /fluorite funksionon." };
}
function isInSetup(adminId) {
    return !!setupStates[adminId];
}
