"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadData = loadData;
exports.saveData = saveData;
exports.updateData = updateData;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const DATA_FILE = path_1.default.join(process.cwd(), "data", "bot-data.json");
const defaultData = {
    admins: [],
    bots: [],
    accounts: [],
    bannedUsers: [],
    keyReceivers: [],
    language: "en",
    timeControl: { enabled: false, startHour: 0, endHour: 24 },
};
function ensureDir() {
    const dir = path_1.default.dirname(DATA_FILE);
    if (!fs_1.default.existsSync(dir))
        fs_1.default.mkdirSync(dir, { recursive: true });
}
function loadData() {
    ensureDir();
    if (!fs_1.default.existsSync(DATA_FILE)) {
        saveData(defaultData);
        return { ...defaultData };
    }
    try {
        return { ...defaultData, ...JSON.parse(fs_1.default.readFileSync(DATA_FILE, "utf-8")) };
    }
    catch {
        return { ...defaultData };
    }
}
function saveData(data) {
    ensureDir();
    fs_1.default.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), "utf-8");
}
function updateData(fn) {
    const updated = fn(loadData());
    saveData(updated);
    return updated;
}
