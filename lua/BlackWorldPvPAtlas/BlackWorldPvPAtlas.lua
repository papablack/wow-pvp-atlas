-- Black World PvP Atlas - Pixel Bridge with player identity metadata

local ADDON_NAME = "BlackWorldPvPAtlas"
local VERSION = "0.9.0"

local BASE_PIXEL_COUNT = 14
local HOSTILE_TARGET_HISTORY_CAPACITY = 64
local PIXEL_COUNT = BASE_PIXEL_COUNT + HOSTILE_TARGET_HISTORY_CAPACITY * 2
local PIXEL_SIZE = 4
local PIXEL_INTERVAL = 0.25
local CONTINENT_MAP_CODES = { [1414] = 1, [1415] = 2 }
local CONTINENT_TILE_RANGES = {
    [1] = { minX = 0, maxX = 56, minY = 0, maxY = 55 },
    [2] = { minX = 17, maxX = 58, minY = 7, maxY = 61 }
}
local ADT_TILE_SIZE = 533.33333
local ADT_HALF_EXTENT = 32 * ADT_TILE_SIZE
local CLASS_IDS = {
    WARRIOR = 1, PALADIN = 2, HUNTER = 3, ROGUE = 4, PRIEST = 5,
    SHAMAN = 6, MAGE = 7, WARLOCK = 8, DRUID = 9, DEATHKNIGHT = 10,
    MONK = 11, DEMONHUNTER = 12, EVOKER = 13
}

local floor = math.floor

local pixelFrame = nil
local pixels = {}
local elapsedAcc = 0
local isPvpInstance = false
local isInInstance = false  -- Track if in any instance (dungeon, raid, scenario, etc.)
local playerGUID = nil
local ownPetGUID = nil
local playerClassID = 0
local playerGUIDHash = 0
local ownPetGUIDHash = 0
local playerLevel = 0
local playerFactionCode = 0
local targetMetadata = { guidHash = 0, classID = 0, level = 0, factionCode = 0, isPlayer = false }
local lastHostilePlayerTargetMetadata = nil
local hostilePlayerTargetHistory = {}
local deathTargetMetadata = nil
local lastKillTargetMetadata = nil
local deathPositionSnapshot = nil
local lastKillPositionSnapshot = nil
local killPixelSnapshotHoldUntil = 0
local pixelKillCount = 0
local combatLogStatusCode = 0
local combatLogStatusChecked = false
local combatLogCheckElapsed = 0
local combatLogAlertShown = false
local pendingCombatLogAlert = false
local pendingCombatMessages = {}
local startupMessageShown = false
local playerDeathMessageShown = false

local function Clamp16(v)
    v = floor(v)
    if v < 0 then return 0 end
    if v > 65535 then return 65535 end
    return v
end

local function Clamp8(v)
    v = floor(v)
    if v < 0 then return 0 end
    if v > 255 then return 255 end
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

local function UpdatePvpInstanceStatus()
    if type(IsInInstance) ~= "function" then return end
    local ok, inInstance, instanceType = pcall(IsInInstance)
    if not ok then return end

    -- Track if in ANY instance (dungeon, raid, scenario, pvp, arena, etc.)
    isInInstance = inInstance and (instanceType ~= "none" and instanceType ~= "")
    
    -- Track PvP instance specifically (battleground/arena)
    local nextIsPvpInstance = inInstance and (instanceType == "pvp" or instanceType == "arena")
    isPvpInstance = nextIsPvpInstance
end

local function Msg(text)
    local message = "|cff00ccff[" .. ADDON_NAME .. "]|r " .. text
    if IsInCombat() then
        pendingCombatMessages[#pendingCombatMessages + 1] = message
    else
        print(message)
    end
end

local function GetContinentPosition(mapID, mapX, mapY)
    if not C_Map or not C_Map.GetMapInfo then return nil end

    local currentMapID = mapID
    for _ = 1, 16 do
        local continentCode = CONTINENT_MAP_CODES[currentMapID]
        if continentCode then
            local worldPosition
            if C_Map.GetWorldPosFromMapPos and type(CreateVector2D) == "function" then
                local okVector, mapPosition = pcall(CreateVector2D, mapX, mapY)
                if okVector and mapPosition then
                    local okWorld, _, result = pcall(
                        C_Map.GetWorldPosFromMapPos,
                        mapID,
                        mapPosition
                    )
                    if okWorld and result and result.GetXY then
                        local okXY, worldX, worldY = pcall(result.GetXY, result)
                        if okXY and worldX and worldY then
                            worldPosition = { x = worldX, y = worldY }
                        end
                    end
                end
            end

            if worldPosition then
                local range = CONTINENT_TILE_RANGES[continentCode]
                -- ADT tile X follows world Y; tile Y follows world X.
                local tileX = (ADT_HALF_EXTENT - worldPosition.y) / ADT_TILE_SIZE
                local tileY = (ADT_HALF_EXTENT - worldPosition.x) / ADT_TILE_SIZE
                local x = (tileX - range.minX) / (range.maxX - range.minX + 1)
                local y = (tileY - range.minY) / (range.maxY - range.minY + 1)
                if x >= 0 and x <= 1 and y >= 0 and y <= 1 then
                    return continentCode, x, y
                end
                return nil
            end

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

    local continentCode, continentX, continentY = GetContinentPosition(mapID, x, y)
    return mapID, x, y, continentCode, continentX, continentY
end

local function CapturePositionSnapshot()
    local mapID, x, y, continentCode, continentX, continentY = GetSafePosition()
    if not mapID or not x or not y then return nil end
    return {
        mapID = mapID,
        x = x,
        y = y,
        continentCode = continentCode,
        continentX = continentX,
        continentY = continentY
    }
end

local function WriteChatLogMessage(message)
    if DEFAULT_CHAT_FRAME and DEFAULT_CHAT_FRAME.AddMessage then
        local ok = pcall(DEFAULT_CHAT_FRAME.AddMessage, DEFAULT_CHAT_FRAME, message)
        if ok then return end
    end
    pcall(print, message)
end

local function FlushPendingCombatMessages()
    if IsInCombat() then return end
    for i = 1, #pendingCombatMessages do
        WriteChatLogMessage(pendingCombatMessages[i])
    end
    pendingCombatMessages = {}
end

local function HashGUID(guid)
    if not guid then return 0 end
    local hash = 5381
    for i = 1, #guid do
        hash = (hash * 33 + string.byte(guid, i)) % 4294967296
    end
    return hash
end

local function GetFactionCode(unit)
    if type(UnitFactionGroup) ~= "function" then return 0 end
    local ok, localizedFaction, factionToken = pcall(UnitFactionGroup, unit)
    if not ok then return 0 end
    local faction = factionToken or localizedFaction
    if faction == "Alliance" or faction == _G.ALLIANCE then return 1 end
    if faction == "Horde" or faction == _G.HORDE then return 2 end
    return 0
end

local function GetCombatLogStatusCode()
    if type(LoggingCombat) ~= "function" then return 0 end
    local ok, isLogging = pcall(LoggingCombat)
    if not ok then return 0 end
    return (isLogging == true or isLogging == 1) and 2 or 1
end

local function HideCombatLogDisabledAlert()
    pendingCombatLogAlert = false
    combatLogAlertShown = false
    if type(StaticPopup_Hide) == "function" then
        pcall(StaticPopup_Hide, "BLACKWORLD_PVP_ATLAS_COMBAT_LOG_DISABLED")
    end
end

local function ShowCombatLogDisabledAlert()
    if combatLogAlertShown then return end
    if IsInCombat() then
        pendingCombatLogAlert = true
        return
    end

    pendingCombatLogAlert = false
    combatLogAlertShown = true
    local popupID = "BLACKWORLD_PVP_ATLAS_COMBAT_LOG_DISABLED"
    if type(StaticPopupDialogs) == "table" and type(StaticPopup_Show) == "function" then
        StaticPopupDialogs[popupID] = {
            text = "World PvP Atlas needs WoW combat-log file logging to detect PvP deaths. Enable it now?",
            button1 = "Enable",
            button2 = "Later",
            OnAccept = function()
                if type(LoggingCombat) ~= "function" then
                    Msg("LoggingCombat API is unavailable. Use /combatlog to enable logging.")
                    return
                end
                local okEnable, enableError = pcall(LoggingCombat, true)
                if not okEnable then
                    Msg("Could not enable combat logging: " .. tostring(enableError))
                    return
                end
                combatLogStatusCode = GetCombatLogStatusCode()
                combatLogStatusChecked = false
            end,
            timeout = 0,
            whileDead = true,
            hideOnEscape = true,
            preferredIndex = 3
        }

        local okShow, popup = pcall(StaticPopup_Show, popupID)
        if okShow and popup then return end
    end

    Msg("WoW combat-log file logging is disabled. Type /combatlog to enable it.")
end

local function RefreshCombatLogStatus(forceMessage)
    local nextStatusCode = GetCombatLogStatusCode()
    if combatLogStatusChecked and nextStatusCode == combatLogStatusCode and not forceMessage then return end

    combatLogStatusCode = nextStatusCode
    combatLogStatusChecked = true
    if combatLogStatusCode == 2 then
        HideCombatLogDisabledAlert()
        Msg("WoW combat-log file logging is enabled.")
    elseif combatLogStatusCode == 1 then
        Msg("WoW combat-log file logging is disabled. Type /combatlog to enable it.")
        ShowCombatLogDisabledAlert()
    else
        Msg("Could not read WoW combat-log status.")
    end
end

local function EnsureCombatLogEnabled()
    if GetCombatLogStatusCode() == 2 then
        RefreshCombatLogStatus()
        return
    end

    if type(LoggingCombat) ~= "function" then
        RefreshCombatLogStatus(true)
        return
    end

    local okEnable, enableError = pcall(LoggingCombat, true)
    if not okEnable then
        combatLogStatusCode = GetCombatLogStatusCode()
        combatLogStatusChecked = true
        Msg("Could not automatically enable combat logging. Use /combatlog. " .. tostring(enableError))
        if combatLogStatusCode == 1 then
            ShowCombatLogDisabledAlert()
        end
        return
    end

    RefreshCombatLogStatus(true)
end

local function RefreshPlayerIdentity()
    playerGUID = UnitGUID("player")
    ownPetGUID = UnitGUID("pet")
    playerGUIDHash = HashGUID(playerGUID)
    ownPetGUIDHash = HashGUID(ownPetGUID)
    local _, classFile = UnitClass("player")
    playerClassID = CLASS_IDS[classFile] or 0
    local okLevel, level = pcall(UnitLevel, "player")
    playerLevel = okLevel and type(level) == "number" and Clamp8(level) or 0
    playerFactionCode = GetFactionCode("player")
end

local function RememberHostilePlayerTarget(metadata)
    local previousTarget = nil
    local previousIndex = nil
    for i = 1, #hostilePlayerTargetHistory do
        if hostilePlayerTargetHistory[i].guidHash == metadata.guidHash then
            previousTarget = hostilePlayerTargetHistory[i]
            previousIndex = i
            break
        end
    end

    local rememberedTarget = {
        guidHash = metadata.guidHash,
        classID = metadata.classID ~= 0 and metadata.classID or (previousTarget and previousTarget.classID or 0),
        level = metadata.level ~= 0 and metadata.level or (previousTarget and previousTarget.level or 0),
        factionCode = metadata.factionCode ~= 0 and metadata.factionCode or
            (previousTarget and previousTarget.factionCode or 0),
        isPlayer = true
    }

    if previousIndex then
        table.remove(hostilePlayerTargetHistory, previousIndex)
    elseif #hostilePlayerTargetHistory >= HOSTILE_TARGET_HISTORY_CAPACITY then
        table.remove(hostilePlayerTargetHistory, 1)
    end
    table.insert(hostilePlayerTargetHistory, rememberedTarget)
    lastHostilePlayerTargetMetadata = rememberedTarget
end

local function RefreshTargetMetadata()
    if isInInstance then return end
    local okGUID, guid = pcall(UnitGUID, "target")
    local okPlayer, isPlayer = pcall(UnitIsPlayer, "target")
    local okClass, _, classFile = pcall(UnitClass, "target")
    local okLevel, level = pcall(UnitLevel, "target")

    targetMetadata = {
        guidHash = okGUID and HashGUID(guid) or 0,
        classID = okPlayer and isPlayer and okClass and (CLASS_IDS[classFile] or 0) or 0,
        level = okLevel and type(level) == "number" and Clamp8(level) or 0,
        factionCode = okPlayer and isPlayer and GetFactionCode("target") or 0,
        isPlayer = okPlayer and isPlayer == true
    }

    local okCanAttack, canAttack = pcall(UnitCanAttack, "player", "target")
    if IsInCombat() and targetMetadata.isPlayer and okCanAttack and canAttack and
        targetMetadata.guidHash ~= 0 then
        RememberHostilePlayerTarget(targetMetadata)
    end
end

local function IsPlayerKillMessage(message)
    if type(message) ~= "string" then return false end

    local template = _G.YOU_KILLED
    if type(template) == "string" then
        local prefix = template:match("^(.-)%%")
        if prefix and message:sub(1, #prefix) == prefix then return true end
    end

    return message:match("^You killed .+%.$") ~= nil
end

local function SetPixel(i, r, g, b)
    local tex = pixels[i]
    if tex and tex.SetColorTexture then
        pcall(tex.SetColorTexture, tex, r / 255, g / 255, b / 255, 1)
    end
end

local function UpdatePixels()
    if not pixelFrame or IsInCombat() or isInInstance then return end

    local bytes = { 0, 0, 0, 0, 0, 0 }
    local okDead, isDead = pcall(UnitIsDeadOrGhost, "player")
    local deadByte = (okDead and isDead) and 255 or 0
    local positionSnapshot = deadByte == 255 and deathPositionSnapshot or nil
    if deadByte == 0 and lastKillPositionSnapshot then
        local okTime, now = pcall(GetTime)
        if okTime and type(now) == "number" then
            if killPixelSnapshotHoldUntil == 0 then
                killPixelSnapshotHoldUntil = now + 2
            end
            if now <= killPixelSnapshotHoldUntil then
                positionSnapshot = lastKillPositionSnapshot
            else
                lastKillPositionSnapshot = nil
                killPixelSnapshotHoldUntil = 0
            end
        end
    end
    local mapID, rawX, rawY, continentCode, continentX, continentY
    if positionSnapshot then
        mapID = positionSnapshot.mapID
        rawX = positionSnapshot.x
        rawY = positionSnapshot.y
        continentCode = positionSnapshot.continentCode
        continentX = positionSnapshot.continentX
        continentY = positionSnapshot.continentY
    else
        mapID, rawX, rawY, continentCode, continentX, continentY = GetSafePosition()
    end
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

    local target
    if deadByte == 255 then
        target = deathTargetMetadata
    elseif killPixelSnapshotHoldUntil ~= 0 then
        local okTime, now = pcall(GetTime)
        if okTime and type(now) == "number" and now <= killPixelSnapshotHoldUntil then
            target = lastKillTargetMetadata
        else
            lastKillPositionSnapshot = nil
            killPixelSnapshotHoldUntil = 0
            target = targetMetadata
        end
    else
        target = targetMetadata
    end
    target = target or { guidHash = 0, classID = 0, level = 0, factionCode = 0, isPlayer = false }
    SetPixel(1, bytes[1], deadByte, floor(pixelKillCount / 256))
    SetPixel(2, bytes[2], 0, pixelKillCount % 256)
    SetPixel(3, bytes[3], 0, continentCode or 0)
    SetPixel(4, bytes[4], floor(encodedContinentX / 256), encodedContinentX % 256)
    SetPixel(5, bytes[5], floor(encodedContinentY / 256), encodedContinentY % 256)
    SetPixel(6, bytes[6], 0xA7, 0x51)
    SetPixel(7, playerClassID,
        floor(playerGUIDHash / 16777216) % 256,
        floor(playerGUIDHash / 65536) % 256)
    SetPixel(8,
        floor(playerGUIDHash / 256) % 256,
        playerGUIDHash % 256,
        floor(ownPetGUIDHash / 16777216) % 256)
    SetPixel(9,
        floor(ownPetGUIDHash / 65536) % 256,
        floor(ownPetGUIDHash / 256) % 256,
        ownPetGUIDHash % 256)
    SetPixel(10, 0xB4, 0x04, isPvpInstance and 0xE3 or 0xC3)
    SetPixel(11, playerLevel, playerFactionCode, target.classID)
    SetPixel(12,
        floor(target.guidHash / 16777216) % 256,
        floor(target.guidHash / 65536) % 256,
        floor(target.guidHash / 256) % 256)
    SetPixel(13, target.guidHash % 256, target.level, target.factionCode)
    SetPixel(14, target.isPlayer and 1 or 0, combatLogStatusCode, 0)
    for i = 1, HOSTILE_TARGET_HISTORY_CAPACITY do
        local hostileTarget = hostilePlayerTargetHistory[i]
        local guidHash = hostileTarget and hostileTarget.guidHash or 0
        local classAndFaction = hostileTarget
            and ((hostileTarget.classID % 16) + ((hostileTarget.factionCode % 4) * 16))
            or 0
        local firstPixel = BASE_PIXEL_COUNT + (i - 1) * 2 + 1
        SetPixel(firstPixel,
            floor(guidHash / 16777216) % 256,
            floor(guidHash / 65536) % 256,
            floor(guidHash / 256) % 256)
        SetPixel(firstPixel + 1,
            guidHash % 256,
            classAndFaction,
            hostileTarget and hostileTarget.level or 0)
    end
end

local function CreateSafePixelFrame()
    if pixelFrame or IsInCombat() or isInInstance then return end

    local okFrame, frame = pcall(CreateFrame, "Frame", nil, UIParent)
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

local function HidePixelFrame()
    if pixelFrame then
        pcall(pixelFrame.Hide, pixelFrame)
        pixelFrame = nil
        pixels = {}
    end
end

local function SafeReg(frame, event)
    local ok = pcall(frame.RegisterEvent, frame, event)
    return ok
end

local function SafeSetScript(frame, script, handler)
    pcall(frame.SetScript, frame, script, handler)
end

local okCoreFrame, coreFrame = pcall(CreateFrame, "Frame")
if okCoreFrame and coreFrame then
    SafeReg(coreFrame, "ADDON_LOADED")
    SafeReg(coreFrame, "PLAYER_ENTERING_WORLD")
    SafeReg(coreFrame, "PLAYER_LOGIN")
    SafeReg(coreFrame, "PLAYER_DEAD")
    SafeReg(coreFrame, "PLAYER_ALIVE")
    SafeReg(coreFrame, "PLAYER_UNGHOST")
    SafeReg(coreFrame, "PLAYER_TARGET_CHANGED")
    SafeReg(coreFrame, "CHAT_MSG_COMBAT_HOSTILE_DEATH")
    SafeReg(coreFrame, "ZONE_CHANGED")
    SafeReg(coreFrame, "ZONE_CHANGED_NEW_AREA")
    SafeReg(coreFrame, "UPDATE_INSTANCE_INFO")
    SafeReg(coreFrame, "PLAYER_REGEN_ENABLED")
    SafeReg(coreFrame, "PLAYER_REGEN_DISABLED")
    SafeReg(coreFrame, "UNIT_PET")
end

if coreFrame then SafeSetScript(coreFrame, "OnEvent", function(_, event, ...)
    -- Completely disabled while in any instance (dungeon, raid, battleground, arena, scenario).
    -- Only zone/instance-transition events are processed so we can detect leaving the instance.
    if isInInstance and event ~= "PLAYER_ENTERING_WORLD" and event ~= "ZONE_CHANGED"
        and event ~= "ZONE_CHANGED_NEW_AREA" and event ~= "UPDATE_INSTANCE_INFO" then
        return
    end

    if event == "ADDON_LOADED" then
        local loadedAddon = ...
        if loadedAddon == ADDON_NAME and not startupMessageShown then
            startupMessageShown = true
            Msg("v" .. VERSION .. " pixel bridge active. (/blackatlas test, /blackatlas reset)")
        end
    elseif event == "PLAYER_LOGIN" then
        UpdatePvpInstanceStatus()
        RefreshPlayerIdentity()
        RefreshTargetMetadata()
        EnsureCombatLogEnabled()
        if not IsInCombat() and not isInInstance then
            CreateSafePixelFrame()
        end
    elseif event == "PLAYER_ENTERING_WORLD" then
        UpdatePvpInstanceStatus()
        RefreshPlayerIdentity()
        RefreshTargetMetadata()
        EnsureCombatLogEnabled()
        if not IsInCombat() and not isInInstance then
            CreateSafePixelFrame()
        elseif isInInstance then
            HidePixelFrame()
        end
    elseif event == "PLAYER_DEAD" then
        deathPositionSnapshot = CapturePositionSnapshot()
        RefreshTargetMetadata()
        RefreshCombatLogStatus(true)
        local deathTarget = lastHostilePlayerTargetMetadata
        if not deathTarget and targetMetadata.isPlayer then
            local okCanAttack, canAttack = pcall(UnitCanAttack, "player", "target")
            if okCanAttack and canAttack then
                deathTarget = targetMetadata
            end
        end
        deathTargetMetadata = {
            guidHash = deathTarget and deathTarget.guidHash or 0,
            classID = deathTarget and deathTarget.classID or 0,
            level = deathTarget and deathTarget.level or 0,
            factionCode = deathTarget and deathTarget.factionCode or 0,
            isPlayer = deathTarget and deathTarget.isPlayer or false
        }
        Msg("Death detected — sending to World PvP Atlas via pixel bridge.")
        UpdatePixels()
    elseif event == "PLAYER_ALIVE" or event == "PLAYER_UNGHOST" then
        local okDead, isDead = pcall(UnitIsDeadOrGhost, "player")
        if okDead and not isDead then
            playerDeathMessageShown = false
            deathTargetMetadata = nil
            lastKillTargetMetadata = nil
            deathPositionSnapshot = nil
            lastKillPositionSnapshot = nil
            killPixelSnapshotHoldUntil = 0
            lastHostilePlayerTargetMetadata = nil
        end
        UpdatePixels()
    elseif event == "PLAYER_TARGET_CHANGED" then
        RefreshTargetMetadata()
        UpdatePixels()
    elseif event == "PLAYER_REGEN_DISABLED" then
        lastHostilePlayerTargetMetadata = nil
        hostilePlayerTargetHistory = {}
        RefreshTargetMetadata()
    elseif event == "CHAT_MSG_COMBAT_HOSTILE_DEATH" then
        local message = ...
        if IsPlayerKillMessage(message) then
            RefreshTargetMetadata()
            lastKillTargetMetadata = {
                guidHash = targetMetadata.guidHash,
                classID = targetMetadata.classID,
                level = targetMetadata.level,
                factionCode = targetMetadata.factionCode,
                isPlayer = targetMetadata.isPlayer
            }
            lastKillPositionSnapshot = CapturePositionSnapshot()
            killPixelSnapshotHoldUntil = 0
            pixelKillCount = (pixelKillCount + 1) % 65536
            Msg("PvP kill detected — sending to World PvP Atlas via pixel bridge. Details: " ..
                message)
            UpdatePixels()
        end
    elseif event == "UNIT_PET" then
        local unit = ...
        if unit == "player" then
            RefreshPlayerIdentity()
        end
    elseif event == "PLAYER_REGEN_ENABLED" then
        if not pixelFrame and not isInInstance then
            CreateSafePixelFrame()
        end
        if pendingCombatLogAlert then
            ShowCombatLogDisabledAlert()
        end
        FlushPendingCombatMessages()
        UpdatePixels()
    elseif event == "ZONE_CHANGED" or event == "ZONE_CHANGED_NEW_AREA" or
        event == "UPDATE_INSTANCE_INFO" then
        local wasInInstance = isInInstance
        UpdatePvpInstanceStatus()
        if not wasInInstance and isInInstance then
            -- Just entered an instance
            HidePixelFrame()
        elseif wasInInstance and not isInInstance then
            -- Just left an instance
            if not IsInCombat() then
                CreateSafePixelFrame()
            end
        end
        UpdatePixels()
    else
        UpdatePixels()
    end
end) end

if coreFrame then SafeSetScript(coreFrame, "OnUpdate", function(_, elapsed)
    -- Completely disabled while in any instance.
    if isInInstance then return end

    elapsed = elapsed or 0
    elapsedAcc = elapsedAcc + elapsed
    combatLogCheckElapsed = combatLogCheckElapsed + elapsed
    if combatLogCheckElapsed >= 5 then
        combatLogCheckElapsed = 0
        RefreshCombatLogStatus()
    end
    if elapsedAcc >= PIXEL_INTERVAL then
        elapsedAcc = 0
        UpdatePixels()
    end
end) end

SLASH_BLACKWORLDATLAS1 = "/blackatlas"
SlashCmdList["BLACKWORLDATLAS"] = function(msg)
    local cmd = (msg or ""):match("^%S+")
    cmd = (cmd or ""):lower()

    if cmd == "test" then
        UpdatePixels()
        Msg("Updated position and player identity pixels.")
    elseif cmd == "reset" then
        UpdatePixels()
        Msg("Refreshed position and player identity pixels.")
    else
        Msg("v" .. VERSION .. " pixel bridge active. (/blackatlas test, /blackatlas reset)")
    end
end