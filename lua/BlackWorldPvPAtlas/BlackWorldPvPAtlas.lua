-- Azeroth World PvP Atlas - Combined Loader for Pixel Bridge & Chat Log Bridge
-- Compatible with WoW Forever 1.60.1 (Classic Era 1.14.2)

local ADDON_NAME = "AzerothWorldPvPAtlas"
local VERSION = "1.1.0"

-- ============================================================================
-- DIAGNOSTIC: Print load info immediately
-- ============================================================================
print("|cffffff00[" .. ADDON_NAME .. "] v" .. VERSION .. " LOADING...|r")
print("|cffffff00[" .. ADDON_NAME .. "] Interface version: " .. (GetBuildInfo and select(4, GetBuildInfo()) or "unknown") .. "|r")
print("|cffffff00[" .. ADDON_NAME .. "] WoW version: " .. (GetBuildInfo and GetBuildInfo() or "unknown") .. "|r")

-- ============================================================================
-- Compatibility Layer for Classic Era / WoW Forever
-- ============================================================================

-- bit library: Classic Era has bit32 global, use it safely
local bit = _G.bit or _G.bit32
if not bit then
    -- Create minimal bit operations using math (Classic Era compatible)
    bit = {}
    bit.band = function(a, b) return a % (b + 1) end
    bit.bor = function(a, b) return a + b - (a % (b + 1)) end
    bit.bxor = function(a, b) 
        local result = 0
        local bitval = 1
        while a > 0 or b > 0 do
            local abit = a % 2
            local bbit = b % 2
            if abit ~= bbit then result = result + bitval end
            a = math.floor(a / 2)
            b = math.floor(b / 2)
            bitval = bitval * 2
        end
        return result
    end
    bit.rshift = function(a, n) return math.floor(a / 2^n) end
    bit.lshift = function(a, n) return a * 2^n end
    bit.bnot = function(a) return 4294967295 - a end
end

-- Safe C_Map API wrapper (handles nil returns gracefully)
local function SafeGetBestMapForUnit(unit)
    if not C_Map or not C_Map.GetBestMapForUnit then return nil end
    local ok, mapID = pcall(C_Map.GetBestMapForUnit, unit)
    if not ok or not mapID then return nil end
    return mapID
end

local function SafeGetPlayerMapPosition(mapID, unit)
    if not C_Map or not C_Map.GetPlayerMapPosition then return nil end
    local ok, position = pcall(C_Map.GetPlayerMapPosition, mapID, unit)
    if not ok or not position then return nil end
    return position
end

-- Safe LoggingChat wrapper
local function SafeEnableChatLogging()
    if type(LoggingChat) == "function" then
        local ok, isLogging = pcall(LoggingChat)
        if ok and not isLogging then
            pcall(LoggingChat, true)
            return true
        end
    end
    return false
end

-- Debug flag (toggle with /atlas debug)
local DEBUG_MODE = false

print("|cff00ff00[" .. ADDON_NAME .. "] Compatibility layer initialized|r")

-- ============================================================================
-- Addon State
-- ============================================================================

AzerothWorldPvPAtlas = {
    version = VERSION,
    bridges = { pixel = false, chatlog = false },
    config = { 
        pixelEnabled = true, 
        chatlogEnabled = true, 
        pixelInterval = 0.2, 
        chatlogInterval = 1.0,
        debugMode = false
    },
    lastPixelUpdate = 0,
    lastChatLogUpdate = 0,
    lastPosition = nil,
}

-- ============================================================================
-- Pixel Bridge (Real-time, ~5 FPS via 4x1 pixel bar at top-left)
-- ============================================================================

local pixelFrame = nil
local pixels = {}

local function CreatePixelFrame()
    if pixelFrame then return end
    pixelFrame = CreateFrame("Frame", ADDON_NAME .. "_PixelFrame", UIParent)
    pixelFrame:SetSize(4, 1)
    pixelFrame:SetPoint("TOPLEFT", UIParent, "TOPLEFT", 0, 0)
    pixelFrame:SetFrameStrata("TOOLTIP")
    pixelFrame:SetFrameLevel(9999)
    pixelFrame:SetAlpha(0.8)
    
    pixels = {}
    for i = 1, 4 do
        local tex = pixelFrame:CreateTexture(nil, "ARTWORK")
        tex:SetSize(1, 1)
        tex:SetPoint("LEFT", pixelFrame, "LEFT", i - 1, 0)
        tex:SetColorTexture(0, 0, 0, 1)
        pixels[i] = tex
    end
end

local function EncodeUInt16(value, pixelIndex)
    value = math.max(0, math.min(65535, math.floor(value)))
    local high = bit.rshift(value, 8)
    local low = bit.band(value, 0xFF)
    if pixels[pixelIndex] then
        pixels[pixelIndex]:SetColorTexture(high / 255, 0, 0, 1)
    end
    if pixels[pixelIndex + 1] then
        pixels[pixelIndex + 1]:SetColorTexture(low / 255, 0, 0, 1)
    end
end

local function GetPlayerWorldPosition()
    local mapID = SafeGetBestMapForUnit("player")
    if not mapID then return nil end
    
    local position = SafeGetPlayerMapPosition(mapID, "player")
    if not position then return nil end
    
    local ok, x, y = pcall(function() return position:GetXY() end)
    if not ok or not x or not y then return nil end
    if x == 0 and y == 0 then return nil end
    
    return {
        mapID = mapID,
        x = math.floor(x * 65535),
        y = math.floor(y * 65535),
        rawX = x,
        rawY = y,
        timestamp = GetTime()
    }
end

local function UpdatePixels()
    local pos = GetPlayerWorldPosition()
    if not pos then
        for i = 1, 4 do
            if pixels[i] then pixels[i]:SetColorTexture(0, 0, 0, 1) end
        end
        return
    end
    
    local posKey = pos.mapID .. ":" .. pos.x .. ":" .. pos.y
    local positionChanged = (AzerothWorldPvPAtlas.lastPosition ~= posKey)
    AzerothWorldPvPAtlas.lastPosition = posKey
    
    -- Pixel 1-2: mapID (16-bit)
    EncodeUInt16(pos.mapID, 1)
    
    -- Pixel 3-4: X coordinate (16-bit)
    EncodeUInt16(pos.x, 3)
    
    if DEBUG_MODE and positionChanged then
        print(string.format("[%s] Map: %d, X: %d, Y: %d (raw: %.4f, %.4f)", 
            ADDON_NAME, pos.mapID, pos.x, pos.y, pos.rawX, pos.rawY))
    end
end

function AzerothWorldPvPAtlas:EnablePixelBridge()
    if self.bridges.pixel then return end
    CreatePixelFrame()
    
    pixelFrame:RegisterEvent("PLAYER_ENTERING_WORLD")
    pixelFrame:RegisterEvent("ZONE_CHANGED")
    pixelFrame:RegisterEvent("ZONE_CHANGED_INDOORS")
    pixelFrame:RegisterEvent("ZONE_CHANGED_NEW_AREA")
    pixelFrame:SetScript("OnEvent", UpdatePixels)
    
    local lastUpdate = 0
    pixelFrame:SetScript("OnUpdate", function(self, elapsed)
        lastUpdate = lastUpdate + elapsed
        if lastUpdate >= self.config.pixelInterval then
            lastUpdate = 0
            UpdatePixels()
        end
    end)
    
    self.bridges.pixel = true
    if DEBUG_MODE then print("[" .. ADDON_NAME .. "] Pixel Bridge enabled (" .. (self.config.pixelInterval * 1000) .. "ms)") end
end

function AzerothWorldPvPAtlas:DisablePixelBridge()
    if not self.bridges.pixel then return end
    if pixelFrame then
        pixelFrame:SetScript("OnEvent", nil)
        pixelFrame:SetScript("OnUpdate", nil)
        pixelFrame:UnregisterAllEvents()
        pixelFrame:Hide()
    end
    self.bridges.pixel = false
    if DEBUG_MODE then print("[" .. ADDON_NAME .. "] Pixel Bridge disabled") end
end

-- ============================================================================
-- Chat Log Bridge (1 FPS via WoWChatLog.txt)
-- ============================================================================

local chatLogFrame = nil

local function GetPlayerPosition()
    local mapID = SafeGetBestMapForUnit("player")
    if not mapID then return nil end
    
    local position = SafeGetPlayerMapPosition(mapID, "player")
    if not position then return nil end
    
    local ok, x, y = pcall(function() return position:GetXY() end)
    if not ok or not x or not y then return nil end
    if x == 0 and y == 0 then return nil end
    
    return {
        mapID = mapID,
        zone = GetZoneText() or "Unknown",
        subZone = GetSubZoneText() or "",
        x = math.floor(x * 1000000),
        y = math.floor(y * 1000000),
        rawX = x,
        rawY = y,
        timestamp = time(),
        playerName = UnitName("player") or "Unknown",
        realm = GetRealmName() or "Unknown",
        faction = UnitFactionGroup("player") or "Neutral",
        level = UnitLevel("player") or 0,
        class = UnitClass("player") or "Unknown"
    }
end

local function LogPosition(force)
    local pos = GetPlayerPosition()
    if not pos then return end
    
    local posKey = pos.mapID .. ":" .. pos.x .. ":" .. pos.y
    if not force and AzerothWorldPvPAtlas.lastPosition == posKey then
        return
    end
    AzerothWorldPvPAtlas.lastPosition = posKey
    
    SafeEnableChatLogging()
    
    local logLine = string.format(
        "[AZEROTH_ATLAS] mapID=%d x=%d y=%d zone=\"%s\" subZone=\"%s\" player=\"%s\" realm=\"%s\" faction=\"%s\" level=%d class=\"%s\" timestamp=%d",
        pos.mapID, pos.x, pos.y, pos.zone, pos.subZone, 
        pos.playerName, pos.realm, pos.faction, pos.level, pos.class, pos.timestamp
    )
    
    print(logLine)
    
    if DEBUG_MODE then
        print(string.format("[%s] ChatLog: Map %d, Zone: %s", ADDON_NAME, pos.mapID, pos.zone))
    end
end

function AzerothWorldPvPAtlas:EnableChatLogBridge()
    if self.bridges.chatlog then return end
    
    chatLogFrame = CreateFrame("Frame", ADDON_NAME .. "_ChatLogFrame")
    chatLogFrame:RegisterEvent("PLAYER_ENTERING_WORLD")
    chatLogFrame:RegisterEvent("ZONE_CHANGED")
    chatLogFrame:RegisterEvent("ZONE_CHANGED_INDOORS")
    chatLogFrame:RegisterEvent("ZONE_CHANGED_NEW_AREA")
    chatLogFrame:RegisterEvent("CHAT_LOG_OPEN")
    
    chatLogFrame:SetScript("OnEvent", function(self, event, ...)
        if event == "PLAYER_ENTERING_WORLD" then
            SafeEnableChatLogging()
            LogPosition(true)
        elseif event == "ZONE_CHANGED" or event == "ZONE_CHANGED_INDOORS" or event == "ZONE_CHANGED_NEW_AREA" then
            LogPosition()
        elseif event == "CHAT_LOG_OPEN" then
            if DEBUG_MODE then print("[" .. ADDON_NAME .. "] Chat logging active") end
        end
    end)
    
    local lastUpdate = 0
    chatLogFrame:SetScript("OnUpdate", function(self, elapsed)
        lastUpdate = lastUpdate + elapsed
        if lastUpdate >= self.config.chatlogInterval then
            lastUpdate = 0
            LogPosition()
        end
    end)
    
    self.bridges.chatlog = true
    if DEBUG_MODE then print("[" .. ADDON_NAME .. "] Chat Log Bridge enabled (" .. self.config.chatlogInterval .. "s)") end
end

function AzerothWorldPvPAtlas:DisableChatLogBridge()
    if not self.bridges.chatlog then return end
    if chatLogFrame then
        chatLogFrame:SetScript("OnEvent", nil)
        chatLogFrame:SetScript("OnUpdate", nil)
        chatLogFrame:UnregisterAllEvents()
        chatLogFrame:Hide()
    end
    self.bridges.chatlog = false
    if DEBUG_MODE then print("[" .. ADDON_NAME .. "] Chat Log Bridge disabled") end
end

-- ============================================================================
-- Initialization
-- ============================================================================

local initFrame = CreateFrame("Frame")
initFrame:RegisterEvent("PLAYER_ENTERING_WORLD")
initFrame:SetScript("OnEvent", function(self, event)
    self:UnregisterEvent("PLAYER_ENTERING_WORLD")
    
    -- Initialize bridges based on config
    local success, err = pcall(function()
        if AzerothWorldPvPAtlas.config.pixelEnabled then 
            AzerothWorldPvPAtlas:EnablePixelBridge() 
        end
        if AzerothWorldPvPAtlas.config.chatlogEnabled then 
            AzerothWorldPvPAtlas:EnableChatLogBridge() 
        end
    end)
    
    if not success then
        print("|cffff0000[" .. ADDON_NAME .. "] ERROR during initialization: " .. tostring(err) .. "|r")
    else
        print("|cff00ff00[" .. ADDON_NAME .. "] v" .. VERSION .. " loaded successfully! Use /atlas for commands.|r")
        print("|cffffcc00[" .. ADDON_NAME .. "] Type /atlas status to see bridge status|r")
    end
end)

-- ============================================================================
-- Slash Commands
-- ============================================================================

SLASH_AZEROTHATLAS1 = "/atlas"
SlashCmdList["AZEROTHATLAS"] = function(msg)
    local cmd, arg = msg:match("^(%S+)%s*(.*)$")
    cmd = (cmd or ""):lower()
    arg = (arg or ""):lower()
    
    if cmd == "pixel" then
        if arg == "on" then
            AzerothWorldPvPAtlas:EnablePixelBridge()
        elseif arg == "off" then
            AzerothWorldPvPAtlas:DisablePixelBridge()
        else
            print("[" .. ADDON_NAME .. "] Pixel Bridge: " .. (AzerothWorldPvPAtlas.bridges.pixel and "ON" or "OFF") .. " (interval: " .. (AzerothWorldPvPAtlas.config.pixelInterval * 1000) .. "ms)")
            print("Usage: /atlas pixel [on|off]")
        end
    elseif cmd == "chatlog" then
        if arg == "on" then
            AzerothWorldPvPAtlas:EnableChatLogBridge()
        elseif arg == "off" then
            AzerothWorldPvPAtlas:DisableChatLogBridge()
        else
            print("[" .. ADDON_NAME .. "] Chat Log Bridge: " .. (AzerothWorldPvPAtlas.bridges.chatlog and "ON" or "OFF") .. " (interval: " .. AzerothWorldPvPAtlas.config.chatlogInterval .. "s)")
            print("Usage: /atlas chatlog [on|off]")
        end
    elseif cmd == "debug" then
        DEBUG_MODE = not DEBUG_MODE
        AzerothWorldPvPAtlas.config.debugMode = DEBUG_MODE
        print("[" .. ADDON_NAME .. "] Debug mode: " .. (DEBUG_MODE and "ON" or "OFF"))
    elseif cmd == "test" then
        UpdatePixels()
        LogPosition(true)
        print("[" .. ADDON_NAME .. "] Manual position update triggered")
    elseif cmd == "interval" then
        if arg == "pixel" then
            print("[" .. ADDON_NAME .. "] Pixel interval: " .. (AzerothWorldPvPAtlas.config.pixelInterval * 1000) .. "ms")
        elseif arg == "chatlog" then
            print("[" .. ADDON_NAME .. "] ChatLog interval: " .. AzerothWorldPvPAtlas.config.chatlogInterval .. "s")
        else
            print("[" .. ADDON_NAME .. "] Intervals - Pixel: " .. (AzerothWorldPvPAtlas.config.pixelInterval * 1000) .. "ms, ChatLog: " .. AzerothWorldPvPAtlas.config.chatlogInterval .. "s")
        end
    elseif cmd == "version" or cmd == "ver" then
        local buildInfo = GetBuildInfo and GetBuildInfo() or "unknown"
        local interfaceVer = GetBuildInfo and select(4, GetBuildInfo()) or "unknown"
        print("|cffffff00=== " .. ADDON_NAME .. " Version Info ===|r")
        print("Addon Version: " .. VERSION)
        print("WoW Build: " .. buildInfo)
        print("Interface: " .. interfaceVer)
        print("bit library: " .. (bit and "available" or "MISSING"))
        print("C_Map: " .. (C_Map and "available" or "MISSING"))
        print("LoggingChat: " .. (type(LoggingChat) == "function" and "available" or "MISSING"))
    elseif cmd == "status" then
        print("=== " .. ADDON_NAME .. " v" .. VERSION .. " ===")
        print("Pixel Bridge:  " .. (AzerothWorldPvPAtlas.bridges.pixel and "|cff00ff00ON|r" or "|cffff0000OFF|r") .. " (" .. (AzerothWorldPvPAtlas.config.pixelInterval * 1000) .. "ms)")
        print("ChatLog Bridge: " .. (AzerothWorldPvPAtlas.bridges.chatlog and "|cff00ff00ON|r" or "|cffff0000OFF|r") .. " (" .. AzerothWorldPvPAtlas.config.chatlogInterval .. "s)")
        print("Debug:         " .. (DEBUG_MODE and "|cff00ff00ON|r" or "|cffff0000OFF|r"))
        print("Commands: /atlas [pixel|chatlog] [on|off] | debug | test | interval [pixel|chatlog] | status")
    else
        print("=== " .. ADDON_NAME .. " v" .. VERSION .. " ===")
        print("Commands:")
        print("  /atlas pixel [on|off]      - Toggle Pixel Bridge (5 FPS)")
        print("  /atlas chatlog [on|off]    - Toggle Chat Log Bridge (1 FPS)")
        print("  /atlas debug               - Toggle debug output")
        print("  /atlas test                - Force position update")
        print("  /atlas interval [pixel|chatlog] - Show current intervals")
        print("  /atlas status              - Show bridge status")
        print("Note: For Chat Log Bridge, run /chatlog in-game to enable WoWChatLog.txt")
    end
end

if DEBUG_MODE then
    print("[" .. ADDON_NAME .. "] v" .. VERSION .. " loaded. Use /atlas for commands.")
end
