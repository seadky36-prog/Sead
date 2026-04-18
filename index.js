"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const config_1 = require("./config");
const userbot_1 = require("./userbot");
const admin_bot_1 = require("./admin-bot");
const subbot_runner_1 = require("./subbot-runner");
async function main() {
    console.log("🚀 Starting FLOURITE Bot System...");
    // Validate config
    try {
        const cfg = (0, config_1.getConfig)();
        console.log(`✅ Config loaded. Admin ID: ${cfg.ADMIN_ID}`);
    }
    catch (err) {
        console.error("❌", err);
        process.exit(1);
    }
    // Start userbot (if session exists)
    await (0, userbot_1.initUserbot)();
    // Start admin control bot
    (0, admin_bot_1.startAdminBot)();
    // Start all sub-bots that were previously added
    await (0, subbot_runner_1.startAllSubBots)();
    console.log("✅ All systems running. Send /start to your bot.");
    console.log("💡 Send /setup to your admin bot to authenticate your Telegram account.");
}
main().catch(console.error);
