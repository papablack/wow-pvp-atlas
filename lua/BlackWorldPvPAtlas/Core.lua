local addonName, ns = ...

ns.ADDON_NAME = addonName
ns.VERSION = "1.3.0"

-- Constants
ns.BASE_PIXEL_COUNT = 14
ns.HOSTILE_TARGET_HISTORY_CAPACITY = 64
ns.PIXEL_COUNT = ns.BASE_PIXEL_COUNT + ns.HOSTILE_TARGET_HISTORY_CAPACITY * 2
ns.PIXEL_SIZE = 4
ns.PIXEL_INTERVAL = 0.25

ns.CONTINENT_MAP_CODES = { [1414] = 1, [1415] = 2 }
ns.CONTINENT_TILE_RANGES = {
    [1] = { minX = 0, maxX = 56, minY = 0, maxY = 55 },
    [2] = { minX = 17, maxX = 58, minY = 7, maxY = 61 }
}
ns.ADT_TILE_SIZE = 533.33333
ns.ADT_HALF_EXTENT = 32 * ns.ADT_TILE_SIZE

ns.CLASS_IDS = {
    WARRIOR = 1, PALADIN = 2, HUNTER = 3, ROGUE = 4, PRIEST = 5,
    SHAMAN = 6, MAGE = 7, WARLOCK = 8, DRUID = 9, DEATHKNIGHT = 10,
    MONK = 11, DEMONHUNTER = 12, EVOKER = 13
}

-- Shared state (accessible by every module via ns)
ns.pixelFrame = nil
ns.pixels = {}
ns.elapsedAcc = 0
ns.combatLogCheckElapsed = 0
ns.isPvpInstance = false
ns.isInInstance = false
ns.playerGUID = nil
ns.ownPetGUID = nil
ns.playerClassID = 0
ns.playerGUIDHash = 0
ns.ownPetGUIDHash = 0
ns.playerLevel = 0
ns.playerFactionCode = 0
ns.targetMetadata = { guidHash = 0, classID = 0, level = 0, factionCode = 0, isPlayer = false }
ns.lastHostilePlayerTargetMetadata = nil
ns.hostilePlayerTargetHistory = {}
ns.deathTargetMetadata = nil
ns.lastKillTargetMetadata = nil
ns.deathPositionSnapshot = nil
ns.lastKillPositionSnapshot = nil
ns.killPixelSnapshotHoldUntil = 0
ns.pixelKillCount = 0
ns.combatLogStatusCode = 0
ns.combatLogStatusChecked = false
ns.combatLogAlertShown = false
ns.pendingCombatLogAlert = false
ns.pendingCombatMessages = {}
ns.startupMessageShown = false
ns.playerDeathMessageShown = false

-- Settings (persisted via SavedVariables)
if not BlackWorldPvPAtlasDB then
    BlackWorldPvPAtlasDB = {
        settings = {},
        deaths = {},
        kills = {},
        last_position = nil,
        last_modified = 0,
    }
end
ns.db = BlackWorldPvPAtlasDB
ns.settings = ns.db.settings
if ns.settings.pixelTrackingEnabled == nil then
    ns.settings.pixelTrackingEnabled = false
end
if ns.settings.saveDeathKillLocations == nil then
    ns.settings.saveDeathKillLocations = true
end

-- Combat log event queue (scanned every 30 seconds)
ns.pendingCombatLogEvents = {}

-- Local helpers
local floor = math.floor

local function Clamp16(v)
    v = floor(v)
    if v < 0 then return 0 end
    if v > 65535 then return 65535 end
    return v
end
ns.Clamp16 = Clamp16

local function Clamp8(v)
    v = floor(v)
    if v < 0 then return 0 end
    if v > 255 then return 255 end
    return v
end
ns.Clamp8 = Clamp8

function ns.IsInCombat()
    if type(InCombatLockdown) == "function" then
        local ok, locked = pcall(InCombatLockdown)
        if not ok or locked then return true end
    end
    if type(UnitAffectingCombat) == "function" then
        local ok, locked = pcall(UnitAffectingCombat, "player")
        if not ok or locked then return true end
    end
    return false
end

function ns.Msg(text)
    local message = "|cff00ccff[" .. ns.ADDON_NAME .. "]|r " .. text
    if ns.IsInCombat() then
        ns.pendingCombatMessages[#ns.pendingCombatMessages + 1] = message
    else
        print(message)
    end
end

function ns.HashGUID(guid)
    if not guid then return 0 end
    local hash = 5381
    for i = 1, #guid do
        hash = (hash * 33 + string.byte(guid, i)) % 4294967296
    end
    return hash
end