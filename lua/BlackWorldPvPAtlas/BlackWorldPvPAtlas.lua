-- Black World PvP Atlas - Pixel Bridge with PvP combat-log counters

local ADDON_NAME = "BlackWorldPvPAtlas"
local VERSION = "0.7.0"

local PIXEL_COUNT = 6
local PIXEL_SIZE = 4
local PIXEL_INTERVAL = 0.25
local CONTINENT_MAP_CODES = { [1414] = 1, [1415] = 2 }

local floor = math.floor

local pixelFrame = nil
local pixels = {}
local elapsedAcc = 0
local deathCount = 0
local pvpKillCount = 0
local pvpDeathCount = 0
local wasDead = false
local pendingDeathMsg = false
local playerGUID = nil

local function Msg(text)
    print("|cff00ccff[" .. ADDON_NAME .. "]|r " .. text)
end

local function Clamp16(v)
    v = floor(v)
    if v < 0 then return 0 end
    if v > 65535 then return 65535 end
    return v
end

local function IsInCombat()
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

local function GetContinentPosition(mapID)
    if not C_Map or not C_Map.GetMapInfo then return nil end

    local currentMapID = mapID
    for _ = 1, 16 do
        local continentCode = CONTINENT_MAP_CODES[currentMapID]
        if continentCode then
            local okPos, pos = pcall(C_Map.GetPlayerMapPosition, currentMapID, "player")
            if not okPos or not pos or not pos.GetXY then return nil end
            local okXY, x, y = pcall(pos.GetXY, pos)
            if not okXY or not x or not y then return nil end
            return continentCode, x, y
        end

        local okInfo, mapInfo = pcall(C_Map.GetMapInfo, currentMapID)
        if not okInfo or not mapInfo or not mapInfo.parentMapID or mapInfo.parentMapID == 0 then return nil end
        currentMapID = mapInfo.parentMapID
    end

    return nil
end

local function GetSafePosition()
    if not C_Map or not C_Map.GetBestMapForUnit or not C_Map.GetPlayerMapPosition then
        return nil
    end
    local okMap, mapID = pcall(C_Map.GetBestMapForUnit, "player")
    if not okMap or not mapID then return nil end

    local okPos, pos = pcall(C_Map.GetPlayerMapPosition, mapID, "player")
    if not okPos or not pos or not pos.GetXY then return nil end

    local okXY, x, y = pcall(pos.GetXY, pos)
    if not okXY or not x or not y or (x == 0 and y == 0) then
        return nil
    end

    local continentCode, continentX, continentY = GetContinentPosition(mapID)
    return mapID, x, y, continentCode, continentX, continentY
end

local function SetPixel(i, r, g, b)
    local tex = pixels[i]
    if tex and tex.SetColorTexture then
        pcall(tex.SetColorTexture, tex, r / 255, g / 255, b / 255, 1)
    end
end

local function HasCombatLogFlag(flags, flag)
    return type(flags) == "number" and type(flag) == "number"
        and floor(flags / flag) % 2 == 1
end

local function IsPlayerOrPlayerControlled(guid, flags)
    if guid and guid:match("^Player%-") then return true end

    local playerTypeFlag = COMBATLOG_OBJECT_TYPE_PLAYER or 0x00000400
    local playerControlFlag = COMBATLOG_OBJECT_CONTROL_PLAYER or 0x00000100
    return HasCombatLogFlag(flags, playerTypeFlag)
        or HasCombatLogFlag(flags, playerControlFlag)
end

local function UpdatePixels()
    if not pixelFrame then return end

    local bytes = { 0, 0, 0, 0, 0, 0 }
    local mapID, rawX, rawY, continentCode, continentX, continentY = GetSafePosition()
    local encodedContinentX = continentX and Clamp16(continentX * 65535) or 0
    local encodedContinentY = continentY and Clamp16(continentY * 65535) or 0
    if mapID and rawX and rawY then
        local x = Clamp16(rawX * 65535)
        local y = Clamp16(rawY * 65535)
        local m = Clamp16(mapID)
        bytes = {
            floor(m / 256), m % 256,
            floor(x / 256), x % 256,
            floor(y / 256), y % 256,
        }
    end

    local okDead, isDead = pcall(UnitIsDeadOrGhost, "player")
    local deadByte = (okDead and isDead) and 255 or 0
    local killCount = pvpKillCount % 65536
    local deathCounter = pvpDeathCount % 65536

    SetPixel(1, bytes[1], deadByte, floor(deathCounter / 256))
    SetPixel(2, bytes[2], deathCounter % 256, floor(killCount / 256))
    SetPixel(3, bytes[3], killCount % 256, continentCode or 0)
    SetPixel(4, bytes[4], floor(encodedContinentX / 256), encodedContinentX % 256)
    SetPixel(5, bytes[5], floor(encodedContinentY / 256), encodedContinentY % 256)
    SetPixel(6, bytes[6], 0xA7, 0x51)
end

local function FlushPendingDeathMsg()
    if not pendingDeathMsg then return end
    pendingDeathMsg = false

    local mapID, rawX, rawY = GetSafePosition()
    if mapID and rawX and rawY then
        Msg(string.format("Death #%d logged at map %d (%.1f, %.1f).", deathCount, mapID, rawX * 100, rawY * 100))
    else
        Msg(string.format("Death #%d logged.", deathCount))
    end
    UpdatePixels()
end

local function CreateSafePixelFrame()
    if pixelFrame or IsInCombat() then return end

    local okFrame, frame = pcall(CreateFrame, "Frame", ADDON_NAME .. "_PixelFrame", UIParent)
    if not okFrame or not frame then return end

    pcall(frame.SetSize, frame, PIXEL_COUNT * PIXEL_SIZE, PIXEL_SIZE)
    pcall(frame.SetPoint, frame, "TOPLEFT", UIParent, "TOPLEFT", 0, 0)

    local created = {}
    for i = 1, PIXEL_COUNT do
        local okTex, tex = pcall(frame.CreateTexture, frame, nil, "OVERLAY")
        if okTex and tex then
            pcall(tex.SetSize, tex, PIXEL_SIZE, PIXEL_SIZE)
            pcall(tex.SetPoint, tex, "TOPLEFT", frame, "TOPLEFT", (i - 1) * PIXEL_SIZE, 0)
            pcall(tex.SetColorTexture, tex, 0, 0, 0, 1)
            created[i] = tex
        end
    end

    pixelFrame = frame
    pixels = created
    UpdatePixels()
end

local function SafeReg(frame, event)
    pcall(frame.RegisterEvent, frame, event)
end

local coreFrame = CreateFrame("Frame", ADDON_NAME .. "_CoreFrame")
SafeReg(coreFrame, "PLAYER_ENTERING_WORLD")
SafeReg(coreFrame, "PLAYER_DEAD")
SafeReg(coreFrame, "PLAYER_ALIVE")
SafeReg(coreFrame, "PLAYER_UNGHOST")
SafeReg(coreFrame, "ZONE_CHANGED")
SafeReg(coreFrame, "ZONE_CHANGED_NEW_AREA")
SafeReg(coreFrame, "PLAYER_REGEN_ENABLED")
SafeReg(coreFrame, "COMBAT_LOG_EVENT_UNFILTERED")

coreFrame:SetScript("OnEvent", function(_, event, ...)
    if event == "PLAYER_ENTERING_WORLD" then
        CreateSafePixelFrame()
        playerGUID = UnitGUID("player")
        UpdatePixels()
    elseif event == "COMBAT_LOG_EVENT_UNFILTERED" then
        local eventInfo = { ... }
        if CombatLogGetCurrentEventInfo then
            eventInfo = { CombatLogGetCurrentEventInfo() }
        end
        local subEvent = eventInfo[2]
        local sourceGUID = eventInfo[4]
        local sourceFlags = eventInfo[6]
        local destGUID = eventInfo[8]
        local destFlags = eventInfo[10]
        local sourceIsPlayer = IsPlayerOrPlayerControlled(sourceGUID, sourceFlags)
        local destIsPlayer = IsPlayerOrPlayerControlled(destGUID, destFlags)

        if subEvent == "UNIT_DIED" and destGUID == playerGUID and sourceIsPlayer then
            pvpDeathCount = (pvpDeathCount + 1) % 65536
            Msg("PvP death detected. Session PvP deaths: " .. pvpDeathCount)
            UpdatePixels()
        elseif subEvent == "UNIT_DIED" and sourceGUID == playerGUID and destIsPlayer then
            pvpKillCount = (pvpKillCount + 1) % 65536
            Msg("PvP kill detected. Session PvP kills: " .. pvpKillCount)
            UpdatePixels()
        end
    elseif event == "PLAYER_DEAD" then
        if not wasDead then
            wasDead = true
            deathCount = deathCount + 1
            Msg("Death detected. Session deaths: " .. deathCount)
            pendingDeathMsg = true
            FlushPendingDeathMsg()
        end
    elseif event == "PLAYER_ALIVE" or event == "PLAYER_UNGHOST" then
        wasDead = false
        UpdatePixels()
    elseif event == "PLAYER_REGEN_ENABLED" then
        if not pixelFrame then
            CreateSafePixelFrame()
        end
        FlushPendingDeathMsg()
        UpdatePixels()
    else
        UpdatePixels()
    end
end)

coreFrame:SetScript("OnUpdate", function(_, elapsed)
    FlushPendingDeathMsg()
    elapsedAcc = elapsedAcc + (elapsed or 0)
    if elapsedAcc >= PIXEL_INTERVAL then
        elapsedAcc = 0
        UpdatePixels()
    end
end)

SLASH_AZEROTHATLAS1 = "/atlas"
SlashCmdList["AZEROTHATLAS"] = function(msg)
    local cmd = (msg or ""):match("^%S+")
    cmd = (cmd or ""):lower()

    if cmd == "test" then
        UpdatePixels()
        Msg("Updated pixels. Session PvP kills: " .. pvpKillCount .. ", PvP deaths: " .. pvpDeathCount)
    elseif cmd == "reset" then
        deathCount = 0
        pvpKillCount = 0
        pvpDeathCount = 0
        wasDead = false
        pendingDeathMsg = false
        UpdatePixels()
        Msg("Reset session death counters.")
    else
        Msg("v" .. VERSION .. " pixel bridge active. Session deaths: " .. deathCount .. ", PvP kills: " .. pvpKillCount .. ", PvP deaths: " .. pvpDeathCount .. " (/atlas test, /atlas reset)")
    end
end