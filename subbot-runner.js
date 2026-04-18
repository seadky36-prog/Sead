"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.startAllSubBots = startAllSubBots;
exports.startSubBotById = startSubBotById;
exports.stopSubBotById = stopSubBotById;
exports.getRunningBotIds = getRunningBotIds;
const storage_1 = require("./storage");
const subbot_1 = require("./subbot");
const runningBots = new Map();
async function startAllSubBots() {
    const data = (0, storage_1.loadData)();
    for (const botEntry of data.bots) {
        if (!runningBots.has(botEntry.id)) {
            try {
                const b = (0, subbot_1.startSubBot)(botEntry.token, botEntry.id, botEntry.label);
                runningBots.set(botEntry.id, b);
            }
            catch (err) {
                console.error(`Failed to start subbot ${botEntry.label}:`, err);
            }
        }
    }
}
async function startSubBotById(botId) {
    if (runningBots.has(botId))
        return;
    const data = (0, storage_1.loadData)();
    const botEntry = data.bots.find((b) => b.id === botId);
    if (!botEntry)
        return;
    try {
        const b = (0, subbot_1.startSubBot)(botEntry.token, botEntry.id, botEntry.label);
        runningBots.set(botEntry.id, b);
    }
    catch (err) {
        console.error(`Failed to start subbot ${botEntry.label}:`, err);
    }
}
async function stopSubBotById(botId) {
    const b = runningBots.get(botId);
    if (b) {
        await b.stopPolling();
        runningBots.delete(botId);
    }
}
function getRunningBotIds() {
    return Array.from(runningBots.keys());
}
