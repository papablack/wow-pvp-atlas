-- Azeroth World PvP Atlas - Pixel Bridge, Chat Log Bridge & Death Tracking
-- Target: WoW Forever / Classic Era 1.14.x
--
-- PIXEL PROTOCOL (top-left of the game window, 6 cells, each 4x4 physical px)
--   Cell i is at x = (i-1)*4 .. (i-1)*4+3, y = 0..3. Sample the CENTER (x+2, y+2).
--   Red channel carries data bytes (0-255):
--     cell 1 = mapID high byte    cell 2 = mapID low byte
--     cell 3 = X high byte        cell 4 = X low byte      (X = round(x01 * 65535))
--     cell 5 = Y high byte        cell 6 = Y low byte      (Y = round(y01 * 65535))
--   Cell 1 also carries status:
--     green = 255 if player is dead or a ghost, else 0
--     blue  = death counter (0-255, wraps) - increments on every death
--   All cells are black (0,0,0) when no map position is available
--   (e.g. inside instances); cell 1 green/blue still work then.
--   Needs UI not hidden (Alt+Z hides it) and a windowed/borderless capture of the game client.

local ADDON_NAME = "AzerothWorldPvPAtlas"
local VERSION = "1.3.0"

local DEBUG_MODE = false

-- ============================================================================
-- Helpers
-- ============================================================================

local floor = math.floor

local function Msg(text)
    print("|cff00ccff[" .. ADDON_NAME .. "]|r " .. text)
end

-- Register an event without ever throwing if the client doesn't know it
local function SafeRegister(frame, event)
    local ok = pcall(frame.RegisterEvent, frame, event)
    if not ok and DEBUG_MODE then
        Msg("Event not supported on this client: " .. tostring(event))
    end
    return ok
end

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

-- REMOVED: SafeEnableChatLogging and SafeEnableCombatLogging
-- These functions previously called LoggingChat()/LoggingCombat() which triggers
-- "blocked for action available only for Blizzard UI" on WoW Forever/Classic Era.
-- DO NOT CALL LoggingChat(true) or LoggingCombat(true) EVER - not even in pcall.
-- Users must manually type /chatlog or /combatlog in chat if they want text logs.

local function Clamp16(v)
    v = floor(v)
    if v < 0 then return 0 end
    if v > 65535 then return 65535 end
    return v
end

-- ============================================================================
-- Addon State
-- ============================================================================

AzerothWorldPvPAtlas = {
    version = VERSION,
    bridges = { pixel = false, chatlog = false },
    config = {
        pixelEnabled = true,
        chatlogEnabled = false,   -- off by default; user enables manually
        combatLogEnabled = false, -- off by default; user enables manually
        pixelInterval = 0.2,
        chatlogInterval = 1.0,
        debugMode = false,
    },
    lastPixelKey = nil,   -- each bridge keeps its own dedupe key
    lastChatKey = nil,
}
local Atlas = AzerothWorldPvPAtlas

local deathCount = 0

-- ============================================================================
-- Position
-- ============================================================================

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
        rawX = x,
        rawY = y,
        zone = GetZoneText() or "Unknown",
        subZone = GetSubZoneText() or "",
        timestamp = time(),
        playerName = UnitName("player") or "Unknown",
        realm = GetRealmName() or "Unknown",
        faction = UnitFactionGroup("player") or "Neutral",
        level = UnitLevel("player") or 0,
        class = UnitClass("player") or "Unknown",
    }
end

-- ============================================================================
-- Pixel Bridge (~5 FPS, 6 cells at top-left)
-- ============================================================================

local PIXEL_COUNT = 6
local PIXEL_SIZE = 4 -- cell size in physical pixels (after ApplyPixelScale)

local pixelFrame = nil
local pixels = {}

-- Make 1 frame unit == 1 physical screen pixel so cells are exactly 4x4 px
local function ApplyPixelScale()
    if not pixelFrame then return end
    local scale = 1
    -- GetPhysicalScreenSize may be restricted on some clients; guard with pcall
    if type(GetPhysicalScreenSize) == "function" then
        local ok, _, h = pcall(GetPhysicalScreenSize)
        local uiScale = UIParent:GetEffectiveScale()
        if ok and h and h > 0 and uiScale and uiScale > 0 then
            scale = (768 / h) / uiScale
        end
    end
    -- Guard SetScale in case of protected state
    pcall(pixelFrame.SetScale, pixelFrame, scale)
end

local function CreatePixelFrame()
    if pixelFrame then return end
    -- Guard frame creation during combat lockdown
    if InCombatLockdown() then return end
    
    pixelFrame = CreateFrame("Frame", ADDON_NAME .. "_PixelFrame", UIParent)
    pixelFrame:SetSize(PIXEL_COUNT * PIXEL_SIZE, PIXEL_SIZE)
    pixelFrame:SetPoint("TOPLEFT", UIParent, "TOPLEFT", 0, 0)
    pixelFrame:SetFrameStrata("TOOLTIP")
    pixelFrame:SetFrameLevel(9999)
    -- No SetAlpha here: alpha would blend the cells with the game world and corrupt values.

    pixels = {}
    for i = 1, PIXEL_COUNT do
        local tex = pixelFrame:CreateTexture(nil, "OVERLAY")
        tex:SetSize(PIXEL_SIZE, PIXEL_SIZE)
        tex:SetPoint("TOPLEFT", pixelFrame, "TOPLEFT", (i - 1) * PIXEL_SIZE, 0)
        tex:SetColorTexture(0, 0, 0, 1)
        pixels[i] = tex
    end
    ApplyPixelScale()
end

local function SetPixel(i, r, g, b)
    if pixels[i] then
        pixels[i]:SetColorTexture(r / 255, g / 255, b / 255, 1)
    end
end

local function UpdatePixels()
    if not pixelFrame then return end

    local bytes = { 0, 0, 0, 0, 0, 0 }
    local pos = GetPlayerPosition()
    if pos then
        local x = Clamp16(pos.rawX * 65535)
        local y = Clamp16(pos.rawY * 65535)
        local m = Clamp16(pos.mapID)
        bytes = { floor(m / 256), m % 256, floor(x / 256), x % 256, floor(y / 256), y % 256 }

        local key = m .. ":" .. x .. ":" .. y
        if DEBUG_MODE and Atlas.lastPixelKey ~= key then
            Msg(string.format("Map: %d, X: %d, Y: %d (raw: %.4f, %.4f)", m, x, y, pos.rawX, pos.rawY))
        end
        Atlas.lastPixelKey = key
    else
        Atlas.lastPixelKey = nil
    end

    local dead = UnitIsDeadOrGhost("player") and 255 or 0
    local counter = deathCount % 256

    SetPixel(1, bytes[1], dead, counter)
    for i = 2, PIXEL_COUNT do
        SetPixel(i, bytes[i], 0, 0)
    end
end

function Atlas:EnablePixelBridge()
    if self.bridges.pixel then return end
    -- Defer if in combat
    if InCombatLockdown() then
        Msg("Cannot enable Pixel Bridge in combat. Will retry after combat.")
        local retryFrame = CreateFrame("Frame")
        retryFrame:RegisterEvent("PLAYER_REGEN_ENABLED")
        retryFrame:SetScript("OnEvent", function(self)
            self:UnregisterEvent("PLAYER_REGEN_ENABLED")
            Atlas:EnablePixelBridge()
        end)
        return
    end
    CreatePixelFrame()
    if not pixelFrame then return end
    
    pixelFrame:Show()

    SafeRegister(pixelFrame, "PLAYER_ENTERING_WORLD")
    SafeRegister(pixelFrame, "ZONE_CHANGED")
    SafeRegister(pixelFrame, "ZONE_CHANGED_INDOORS")
    SafeRegister(pixelFrame, "ZONE_CHANGED_NEW_AREA")
    SafeRegister(pixelFrame, "PLAYER_ALIVE")
    SafeRegister(pixelFrame, "PLAYER_UNGHOST")
    SafeRegister(pixelFrame, "UI_SCALE_CHANGED")
    SafeRegister(pixelFrame, "DISPLAY_SIZE_CHANGED")

    pixelFrame:SetScript("OnEvent", function(_, event)
        if event == "UI_SCALE_CHANGED" or event == "DISPLAY_SIZE_CHANGED" or event == "PLAYER_ENTERING_WORLD" then
            ApplyPixelScale()
        end
        UpdatePixels()
    end)

    local lastUpdate = 0
    pixelFrame:SetScript("OnUpdate", function(_, elapsed)
        lastUpdate = lastUpdate + elapsed
        if lastUpdate >= Atlas.config.pixelInterval then
            lastUpdate = 0
            UpdatePixels()
        end
    end)

    self.bridges.pixel = true
    if DEBUG_MODE then Msg("Pixel Bridge enabled (" .. (self.config.pixelInterval * 1000) .. "ms)") end
end

function Atlas:DisablePixelBridge()
    if not self.bridges.pixel then return end
    if pixelFrame then
        pcall(pixelFrame.SetScript, pixelFrame, "OnEvent", nil)
        pcall(pixelFrame.SetScript, pixelFrame, "OnUpdate", nil)
        pcall(pixelFrame.UnregisterAllEvents, pixelFrame)
        pcall(pixelFrame.Hide, pixelFrame)
    end
    self.bridges.pixel = false
    if DEBUG_MODE then Msg("Pixel Bridge disabled") end
end

-- ============================================================================
-- Chat Log Bridge (1 FPS, writes [AZEROTH_ATLAS] lines)
-- NOTE: print() output may not be written to WoWChatLog.txt by the client.
--       Verify with /atlas test and check the file. The pixel bridge is the
--       dependable channel.
-- ============================================================================

local chatLogFrame = nil

local function LogPosition(force)
    local pos = GetPlayerPosition()
    if not pos then return end

    local x6 = floor(pos.rawX * 1000000)
    local y6 = floor(pos.rawY * 1000000)

    local key = pos.mapID .. ":" .. x6 .. ":" .. y6
    if not force and Atlas.lastChatKey == key then return end
    Atlas.lastChatKey = key

    -- Do NOT call SafeEnableChatLogging() here - it triggers protected action blocks
    -- Only log if user has manually enabled chat logging via /atlas chatlog on

    print(string.format(
        "[AZEROTH_ATLAS] mapID=%d x=%d y=%d zone=\"%s\" subZone=\"%s\" player=\"%s\" realm=\"%s\" faction=\"%s\" level=%d class=\"%s\" timestamp=%d",
        pos.mapID, x6, y6, pos.zone, pos.subZone,
        pos.playerName, pos.realm, pos.faction, pos.level, pos.class, pos.timestamp
    ))
end

function Atlas:EnableChatLogBridge()
    if self.bridges.chatlog then return end
    if InCombatLockdown() then
        Msg("Cannot enable ChatLog Bridge in combat. Will retry after combat.")
        local retryFrame = CreateFrame("Frame")
        retryFrame:RegisterEvent("PLAYER_REGEN_ENABLED")
        retryFrame:SetScript("OnEvent", function(self)
            self:UnregisterEvent("PLAYER_REGEN_ENABLED")
            Atlas:EnableChatLogBridge()
        end)
        return
    end

    if not chatLogFrame then
        chatLogFrame = CreateFrame("Frame", ADDON_NAME .. "_ChatLogFrame")
    end
    pcall(chatLogFrame.Show, chatLogFrame)

    SafeRegister(chatLogFrame, "PLAYER_ENTERING_WORLD")
    SafeRegister(chatLogFrame, "ZONE_CHANGED")
    SafeRegister(chatLogFrame, "ZONE_CHANGED_INDOORS")
    SafeRegister(chatLogFrame, "ZONE_CHANGED_NEW_AREA")

    chatLogFrame:SetScript("OnEvent", function(_, event)
        if event == "PLAYER_ENTERING_WORLD" then
            -- Do NOT auto-enable chat logging here
            LogPosition(true)
        else
            LogPosition()
        end
    end)

    local lastUpdate = 0
    chatLogFrame:SetScript("OnUpdate", function(_, elapsed)
        lastUpdate = lastUpdate + elapsed
        if lastUpdate >= Atlas.config.chatlogInterval then
            lastUpdate = 0
            LogPosition()
        end
    end)

    self.bridges.chatlog = true
    if DEBUG_MODE then Msg("Chat Log Bridge enabled (" .. self.config.chatlogInterval .. "s)") end
end

function Atlas:DisableChatLogBridge()
    if not self.bridges.chatlog then return end
    if chatLogFrame then
        pcall(chatLogFrame.SetScript, chatLogFrame, "OnEvent", nil)
        pcall(chatLogFrame.SetScript, chatLogFrame, "OnUpdate", nil)
        pcall(chatLogFrame.UnregisterAllEvents, chatLogFrame)
        pcall(chatLogFrame.Hide, chatLogFrame)
    end
    self.bridges.chatlog = false
    if DEBUG_MODE then Msg("Chat Log Bridge disabled") end
end

-- ============================================================================
-- Death Tracking
--   * bumps the death counter shown in pixel cell 1 (blue) and sets the dead flag (green)
--   * prints a [AZEROTH_ATLAS_DEATH] line with position and last damage source
--   * WoWCombatLog.txt (LoggingCombat) also records UNIT_DIED natively
-- ============================================================================

local playerGUID = nil
local lastDamage = { name = nil, isPlayer = false, spell = nil, time = 0 }

local function IsPlayerFlags(flags)
    -- COMBATLOG_OBJECT_TYPE_PLAYER = 0x400
    return flags and (floor(flags / 0x400) % 2 == 1) or false
end

local function LogDeath()
    deathCount = deathCount + 1

    local killer, killerIsPlayer, spell = "", 0, ""
    if lastDamage.name and (GetTime() - lastDamage.time) <= 15 then
        killer = lastDamage.name
        killerIsPlayer = lastDamage.isPlayer and 1 or 0
        spell = lastDamage.spell or ""
    end
    lastDamage.name = nil

    local pos = GetPlayerPosition()
    local mapID = pos and pos.mapID or 0
    local x6 = pos and floor(pos.rawX * 1000000) or -1
    local y6 = pos and floor(pos.rawY * 1000000) or -1

    -- Do NOT call SafeEnableChatLogging() here - it triggers protected action blocks
    -- Death events are output via print() for WoWChatLog.txt (if user manually enabled /chatlog)
    -- Primary transport is the Pixel Bridge (death counter in cell 1 blue, dead flag in green)

    print(string.format(
        "[AZEROTH_ATLAS_DEATH] mapID=%d x=%d y=%d zone=\"%s\" subZone=\"%s\" player=\"%s\" realm=\"%s\" level=%d class=\"%s\" killer=\"%s\" killerIsPlayer=%d spell=\"%s\" deaths=%d timestamp=%d",
        mapID, x6, y6, GetZoneText() or "Unknown", GetSubZoneText() or "",
        UnitName("player") or "Unknown", GetRealmName() or "Unknown",
        UnitLevel("player") or 0, UnitClass("player") or "Unknown",
        killer, killerIsPlayer, spell, deathCount, time()
    ))

    UpdatePixels() -- push the new counter/flag immediately
end

local deathFrame = CreateFrame("Frame", ADDON_NAME .. "_DeathFrame")
SafeRegister(deathFrame, "PLAYER_ENTERING_WORLD")
SafeRegister(deathFrame, "PLAYER_DEAD")
SafeRegister(deathFrame, "COMBAT_LOG_EVENT_UNFILTERED")

deathFrame:SetScript("OnEvent", function(_, event)
    if event == "COMBAT_LOG_EVENT_UNFILTERED" then
        if not CombatLogGetCurrentEventInfo then return end
        if not playerGUID then playerGUID = UnitGUID("player") end

        local _, sub, _, _, srcName, srcFlags, _, dstGUID = CombatLogGetCurrentEventInfo()
        if dstGUID ~= playerGUID or not sub or sub:sub(-7) ~= "_DAMAGE" then return end

        local spell
        if sub == "SWING_DAMAGE" then
            spell = "Melee"
        elseif sub == "ENVIRONMENTAL_DAMAGE" then
            spell = select(12, CombatLogGetCurrentEventInfo())
        else
            spell = select(13, CombatLogGetCurrentEventInfo())
        end

        lastDamage.name = srcName or "Environment"
        lastDamage.isPlayer = IsPlayerFlags(srcFlags)
        lastDamage.spell = spell and tostring(spell) or "?"
        lastDamage.time = GetTime()
    elseif event == "PLAYER_DEAD" then
        LogDeath()
    elseif event == "PLAYER_ENTERING_WORLD" then
        playerGUID = UnitGUID("player")
    end
end)

-- ============================================================================
-- Initialization
-- ============================================================================

local initFrame = CreateFrame("Frame")
initFrame:RegisterEvent("PLAYER_ENTERING_WORLD")
initFrame:SetScript("OnEvent", function(self)
    self:UnregisterEvent("PLAYER_ENTERING_WORLD")

    -- Defer initialization if in combat
    if InCombatLockdown() then
        local retryFrame = CreateFrame("Frame")
        retryFrame:RegisterEvent("PLAYER_REGEN_ENABLED")
        retryFrame:SetScript("OnEvent", function(rf)
            rf:UnregisterEvent("PLAYER_REGEN_ENABLED")
            Atlas:Init()
        end)
        return
    end

    Atlas:Init()
end)

function Atlas:Init()
    local success, err = pcall(function()
        if Atlas.config.pixelEnabled then Atlas:EnablePixelBridge() end
        if Atlas.config.chatlogEnabled then Atlas:EnableChatLogBridge() end
        -- Do NOT auto-enable combat logging - user must type /atlas combatlog on
    end)

    if not success then
        print("|cffff0000[" .. ADDON_NAME .. "] ERROR during initialization: " .. tostring(err) .. "|r")
    else
        Msg("v" .. VERSION .. " loaded. Type /atlas for commands.")
    end
end

-- ============================================================================
-- Slash Commands
-- ============================================================================

local function OnOff(v)
    return v and "|cff00ff00ON|r" or "|cffff0000OFF|r"
end

SLASH_AZEROTHATLAS1 = "/atlas"
SlashCmdList["AZEROTHATLAS"] = function(msg)
    local cmd, arg = (msg or ""):match("^(%S+)%s*(.*)$")
    cmd = (cmd or ""):lower()
    arg = (arg or ""):lower()

    if cmd == "pixel" then
        if arg == "on" then Atlas:EnablePixelBridge()
        elseif arg == "off" then Atlas:DisablePixelBridge()
        else
            Msg("Pixel Bridge: " .. OnOff(Atlas.bridges.pixel) .. " (" .. (Atlas.config.pixelInterval * 1000) .. "ms)")
            print("Usage: /atlas pixel [on|off]")
        end
    elseif cmd == "chatlog" then
        if arg == "on" then
            Atlas.config.chatlogEnabled = true
            Atlas:EnableChatLogBridge()
            -- CANNOT call LoggingChat(true) - triggers protected action block on WoW Forever
            -- User must manually type "/chatlog" in chat to enable WoWChatLog.txt
            Msg("ChatLog Bridge: ON | Type |cffffff00/chatlog|r in chat to enable WoWChatLog.txt")
        elseif arg == "off" then
            Atlas.config.chatlogEnabled = false
            Atlas:DisableChatLogBridge()
            -- CANNOT call LoggingChat(false) - triggers protected action block
            -- User must manually type "/chatlog" in chat to disable
            Msg("ChatLog Bridge: OFF | Type |cffffff00/chatlog|r in chat to disable WoWChatLog.txt")
        else
            -- CANNOT call LoggingChat() to read - may trigger protected action block
            Msg("ChatLog Bridge: " .. OnOff(Atlas.bridges.chatlog) .. " | Type |cffffff00/chatlog|r to toggle WoWChatLog.txt")
            print("Usage: /atlas chatlog [on|off]")
        end
    elseif cmd == "combatlog" then
        if arg == "on" then
            Atlas.config.combatLogEnabled = true
            -- CANNOT call LoggingCombat(true) - triggers protected action block on WoW Forever
            -- User must manually type "/combatlog" in chat to enable WoWCombatLog.txt
            Msg("CombatLog config: ON | Type |cffffff00/combatlog|r in chat to enable WoWCombatLog.txt")
        elseif arg == "off" then
            Atlas.config.combatLogEnabled = false
            -- CANNOT call LoggingCombat(false) - triggers protected action block
            Msg("CombatLog config: OFF | Type |cffffff00/combatlog|r in chat to disable WoWCombatLog.txt")
        else
            Msg("CombatLog config: " .. OnOff(Atlas.config.combatLogEnabled) .. " | Type |cffffff00/combatlog|r to toggle WoWCombatLog.txt")
            print("Usage: /atlas combatlog [on|off]")
        end
    elseif cmd == "debug" then
        DEBUG_MODE = not DEBUG_MODE
        Atlas.config.debugMode = DEBUG_MODE
        Msg("Debug mode: " .. OnOff(DEBUG_MODE))
    elseif cmd == "test" then
        UpdatePixels()
        LogPosition(true)
        Msg("Manual position update triggered")
    elseif cmd == "interval" then
        Msg("Intervals - Pixel: " .. (Atlas.config.pixelInterval * 1000) .. "ms, ChatLog: " .. Atlas.config.chatlogInterval .. "s")
    elseif cmd == "version" or cmd == "ver" then
        local buildVersion, _, _, interfaceVer = GetBuildInfo()
        print("|cffffff00=== " .. ADDON_NAME .. " Version Info ===|r")
        print("Addon Version: " .. VERSION)
        print("WoW Build: " .. tostring(buildVersion))
        print("Interface: " .. tostring(interfaceVer))
        print("C_Map: " .. (C_Map and "available" or "MISSING"))
        -- Cannot check LoggingChat/LoggingCombat availability - calling them triggers protected action block
        print("LoggingChat: PROTECTED (do not call)")
        print("LoggingCombat: PROTECTED (do not call)")
        print("CombatLogGetCurrentEventInfo: " .. (CombatLogGetCurrentEventInfo and "available" or "MISSING"))
        print("GetPhysicalScreenSize: " .. (type(GetPhysicalScreenSize) == "function" and "available" or "MISSING (pixel cells may not be exactly 4px)"))
    elseif cmd == "status" then
        print("=== " .. ADDON_NAME .. " v" .. VERSION .. " ===")
        print("Pixel Bridge:   " .. OnOff(Atlas.bridges.pixel) .. " (" .. (Atlas.config.pixelInterval * 1000) .. "ms)")
        print("ChatLog Bridge: " .. OnOff(Atlas.bridges.chatlog) .. " (" .. Atlas.config.chatlogInterval .. "s)")
        -- Cannot call LoggingCombat() - triggers protected action block
        print("Combat log:     PROTECTED (type /combatlog in chat to check)")
        print("Debug:          " .. OnOff(DEBUG_MODE))
        print("Deaths this session: " .. deathCount)
    else
        print("=== " .. ADDON_NAME .. " v" .. VERSION .. " ===")
        print("  /atlas pixel [on|off]      - Pixel Bridge (position + death flag)")
        print("  /atlas chatlog [on|off]    - Chat Log Bridge")
        print("  /atlas combatlog [on|off]  - WoWCombatLog.txt (UNIT_DIED events)")
        print("  /atlas debug               - Toggle debug output")
        print("  /atlas test                - Force position update")
        print("  /atlas interval            - Show intervals")
        print("  /atlas version             - API availability")
        print("  /atlas status              - Show status")
    end
end