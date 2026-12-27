local _, ns = ...

local floor = math.floor

local function SetPixel(i, r, g, b)
    local tex = ns.pixels[i]
    if tex and tex.SetColorTexture then
        pcall(tex.SetColorTexture, tex, r / 255, g / 255, b / 255, 1)
    end
end
ns.SetPixel = SetPixel

function ns.UpdatePixels()
    if not ns.settings.pixelTrackingEnabled then return end
    if not ns.pixelFrame or ns.IsInCombat() or ns.isInInstance then return end

    local bytes = { 0, 0, 0, 0, 0, 0 }
    local okDead, isDead = pcall(UnitIsDeadOrGhost, "player")
    local deadByte = (okDead and isDead) and 255 or 0
    local positionSnapshot = deadByte == 255 and ns.deathPositionSnapshot or nil
    if deadByte == 0 and ns.lastKillPositionSnapshot then
        local okTime, now = pcall(GetTime)
        if okTime and type(now) == "number" then
            if ns.killPixelSnapshotHoldUntil == 0 then
                ns.killPixelSnapshotHoldUntil = now + 2
            end
            if now <= ns.killPixelSnapshotHoldUntil then
                positionSnapshot = ns.lastKillPositionSnapshot
            else
                ns.lastKillPositionSnapshot = nil
                ns.killPixelSnapshotHoldUntil = 0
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
        mapID, rawX, rawY, continentCode, continentX, continentY = ns.GetSafePosition()
    end
    local encodedContinentX = continentX and ns.Clamp16(continentX * 65535) or 0
    local encodedContinentY = continentY and ns.Clamp16(continentY * 65535) or 0
    if mapID and rawX and rawY then
        local x = ns.Clamp16(rawX * 65535)
        local y = ns.Clamp16(rawY * 65535)
        local m = ns.Clamp16(mapID)
        bytes = {
            floor(m / 256), m % 256,
            floor(x / 256), x % 256,
            floor(y / 256), y % 256,
        }
    end

    local target
    if deadByte == 255 then
        target = ns.deathTargetMetadata
    elseif ns.killPixelSnapshotHoldUntil ~= 0 then
        local okTime, now = pcall(GetTime)
        if okTime and type(now) == "number" and now <= ns.killPixelSnapshotHoldUntil then
            target = ns.lastKillTargetMetadata
        else
            ns.lastKillPositionSnapshot = nil
            ns.killPixelSnapshotHoldUntil = 0
            target = ns.targetMetadata
        end
    else
        target = ns.targetMetadata
    end
    target = target or { guidHash = 0, classID = 0, level = 0, factionCode = 0, isPlayer = false }
    SetPixel(1, bytes[1], deadByte, floor(ns.pixelKillCount / 256))
    SetPixel(2, bytes[2], 0, ns.pixelKillCount % 256)
    SetPixel(3, bytes[3], 0, continentCode or 0)
    SetPixel(4, bytes[4], floor(encodedContinentX / 256), encodedContinentX % 256)
    SetPixel(5, bytes[5], floor(encodedContinentY / 256), encodedContinentY % 256)
    SetPixel(6, bytes[6], 0xA7, 0x51)
    SetPixel(7, ns.playerClassID,
        floor(ns.playerGUIDHash / 16777216) % 256,
        floor(ns.playerGUIDHash / 65536) % 256)
    SetPixel(8,
        floor(ns.playerGUIDHash / 256) % 256,
        ns.playerGUIDHash % 256,
        floor(ns.ownPetGUIDHash / 16777216) % 256)
    SetPixel(9,
        floor(ns.ownPetGUIDHash / 65536) % 256,
        floor(ns.ownPetGUIDHash / 256) % 256,
        ns.ownPetGUIDHash % 256)
    SetPixel(10, 0xB4, 0x04, ns.isPvpInstance and 0xE3 or 0xC3)
    SetPixel(11, ns.playerLevel, ns.playerFactionCode, target.classID)
    SetPixel(12,
        floor(target.guidHash / 16777216) % 256,
        floor(target.guidHash / 65536) % 256,
        floor(target.guidHash / 256) % 256)
    SetPixel(13, target.guidHash % 256, target.level, target.factionCode)
    SetPixel(14, target.isPlayer and 1 or 0, ns.combatLogStatusCode, 0)
    for i = 1, ns.HOSTILE_TARGET_HISTORY_CAPACITY do
        local hostileTarget = ns.hostilePlayerTargetHistory[i]
        local guidHash = hostileTarget and hostileTarget.guidHash or 0
        local classAndFaction = hostileTarget
            and ((hostileTarget.classID % 16) + ((hostileTarget.factionCode % 4) * 16))
            or 0
        local firstPixel = ns.BASE_PIXEL_COUNT + (i - 1) * 2 + 1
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

function ns.CreateSafePixelFrame()
    if ns.pixelFrame or ns.IsInCombat() or ns.isInInstance then return end

    local okFrame, frame = pcall(CreateFrame, "Frame", nil, UIParent)
    if not okFrame or not frame then return end

    pcall(frame.SetSize, frame, ns.PIXEL_COUNT * ns.PIXEL_SIZE, ns.PIXEL_SIZE)
    pcall(frame.SetPoint, frame, "TOPLEFT", UIParent, "TOPLEFT", 0, 0)

    local created = {}
    for i = 1, ns.PIXEL_COUNT do
        local okTex, tex = pcall(frame.CreateTexture, frame, nil, "OVERLAY")
        if okTex and tex then
            pcall(tex.SetSize, tex, ns.PIXEL_SIZE, ns.PIXEL_SIZE)
            pcall(tex.SetPoint, tex, "TOPLEFT", frame, "TOPLEFT", (i - 1) * ns.PIXEL_SIZE, 0)
            pcall(tex.SetColorTexture, tex, 0, 0, 0, 1)
            created[i] = tex
        end
    end

    ns.pixelFrame = frame
    ns.pixels = created
    ns.UpdatePixels()
end

function ns.HidePixelFrame()
    if ns.pixelFrame then
        pcall(ns.pixelFrame.Hide, ns.pixelFrame)
        ns.pixelFrame = nil
        ns.pixels = {}
    end
end