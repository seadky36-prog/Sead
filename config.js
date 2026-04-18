"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getConfig = getConfig;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
let _config = null;
function getConfig() {
    if (_config)
        return _config;
    if (process.env.BOT_TOKEN) {
        _config = {
            BOT_TOKEN: process.env.BOT_TOKEN,
            ADMIN_ID: parseInt(process.env.ADMIN_ID || "7294172618"),
            API_ID: parseInt(process.env.API_ID || "34665549"),
            API_HASH: process.env.API_HASH || "9b8c814bdbeddcb2855773c5be6b5492",
            KEY_BOT_USERNAME: process.env.KEY_BOT_USERNAME || "ResetFluoriteKeys_Bot",
            OWNER_USERNAME: process.env.OWNER_USERNAME || "elbasanlliu1010",
        };
        return _config;
    }
    const configPath = path_1.default.join(process.cwd(), "config.json");
    if (!fs_1.default.existsSync(configPath)) {
        throw new Error("config.json not found. Please add your BOT_TOKEN.");
    }
    _config = JSON.parse(fs_1.default.readFileSync(configPath, "utf-8"));
    if (!_config.BOT_TOKEN || _config.BOT_TOKEN === "PUT_YOUR_BOT_TOKEN_HERE") {
        throw new Error("Please set your BOT_TOKEN in config.json");
    }
    return _config;
}
