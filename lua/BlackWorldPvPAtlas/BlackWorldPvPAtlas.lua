-- Black World PvP Atlas - Pixel Bridge Only (No Combat Log Hook)

local ADDON_NAME = "BlackWorldPvPAtlas"
local VERSION = "0.7.0"

local PIXEL_COUNT = 6
local PIXEL_SIZE = 4
local PIXEL_INTERVAL = 0.25

local floor = math.floor

local pixelFrame = nil
local pixels = {}
local elapsedAcc = 0
local deathCount = 0
local wasDead = false
local pendingDeathMsg = false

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
    if not InCombatLockdown then return false end
    local ok, locked = pcall(InCombatLockdown)
    return ok and locked or false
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

    return mapID, x, y
end

local function SetPixel(i, r, g, b)
    local tex = pixels[i]
    if tex and tex.SetColorTexture then
        pcall(tex.SetColorTexture, tex, r / 255, g / 255, b / 255, 1)
    end
end

local function UpdatePixels()
    if not pixelFrame or IsInCombat() then return end

    local bytes = { 0, 0, 0, 0, 0, 0 }
    local mapID, rawX, rawY = GetSafePosition()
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
    local counterByte = deathCount % 256

    SetPixel(1, bytes[1], deadByte, counterByte)
    for i = 2, PIXEL_COUNT do
        SetPixel(i, bytes[i], 0, 0)
    end
end

local function FlushPendingDeathMsg()
    if not pendingDeathMsg or IsInCombat() then return end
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

coreFrame:SetScript("OnEvent", function(_, event)
    if event == "PLAYER_ENTERING_WORLD" then
        CreateSafePixelFrame()
        UpdatePixels()
    elseif event == "PLAYER_DEAD" then
        if not wasDead then
            wasDead = true
            deathCount = deathCount + 1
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
    if IsInCombat() then return end
    if not pixelFrame then
        CreateSafePixelFrame()
    end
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
        Msg("Updated pixels. Session deaths: " .. deathCount)
    elseif cmd == "reset" then
        deathCount = 0
        wasDead = false
        pendingDeathMsg = false
        UpdatePixels()
        Msg("Reset session death counter.")
    else
        Msg("v" .. VERSION .. " pixel bridge active. Session deaths: " .. deathCount .. " (/atlas test, /atlas reset)")
    end
end