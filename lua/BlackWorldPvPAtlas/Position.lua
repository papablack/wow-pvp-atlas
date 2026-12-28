local _, ns = ...

function ns.UpdatePvpInstanceStatus()
    if type(IsInInstance) ~= "function" then return end
    local ok, inInstance, instanceType = pcall(IsInInstance)
    if not ok then return end

    ns.isInInstance = inInstance and (instanceType ~= "none" and instanceType ~= "")
    local nextIsPvpInstance = inInstance and (instanceType == "pvp" or instanceType == "arena")
    ns.isPvpInstance = nextIsPvpInstance
end

function ns.GetContinentPosition(mapID, mapX, mapY)
    if not C_Map or not C_Map.GetMapInfo then return nil end

    local currentMapID = mapID
    for _ = 1, 16 do
        local continentCode = ns.CONTINENT_MAP_CODES[currentMapID]
        if continentCode then
            local worldPosition
            if C_Map.GetWorldPosFromMapPos and type(CreateVector2D) == "function" then
                local okVector, mapPosition = pcall(CreateVector2D, mapX, mapY)
                if okVector and mapPosition then
                    local okWorld, _, result = pcall(C_Map.GetWorldPosFromMapPos, mapID, mapPosition)
                    if okWorld and result and result.GetXY then
                        local okXY, worldX, worldY = pcall(result.GetXY, result)
                        if okXY and worldX and worldY then
                            worldPosition = { x = worldX, y = worldY }
                        end
                    end
                end
            end

            if worldPosition then
                local range = ns.CONTINENT_TILE_RANGES[continentCode]
                local tileX = (ns.ADT_HALF_EXTENT - worldPosition.y) / ns.ADT_TILE_SIZE
                local tileY = (ns.ADT_HALF_EXTENT - worldPosition.x) / ns.ADT_TILE_SIZE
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

function ns.GetSafePosition()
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

    local continentCode, continentX, continentY = ns.GetContinentPosition(mapID, x, y)
    return mapID, x, y, continentCode, continentX, continentY
end

function ns.CapturePositionSnapshot()
    local mapID, x, y, continentCode, continentX, continentY = ns.GetSafePosition()
    if not mapID or not x or not y then return nil end
    local snapshot = {
        mapID = mapID,
        x = x,
        y = y,
        continentCode = continentCode,
        continentX = continentX,
        continentY = continentY
    }
    -- Persist last known position so it survives reloads
    if ns.db then
        ns.db.last_position = snapshot
        ns.TouchLastModified()
    end
    return snapshot
end

function ns.RefreshPlayerIdentity()
    ns.playerGUID = UnitGUID("player")
    ns.ownPetGUID = UnitGUID("pet")
    ns.playerGUIDHash = ns.HashGUID(ns.playerGUID)
    ns.ownPetGUIDHash = ns.HashGUID(ns.ownPetGUID)
    local _, classFile = UnitClass("player")
    ns.playerClassID = ns.CLASS_IDS[classFile] or 0
    local okLevel, level = pcall(UnitLevel, "player")
    ns.playerLevel = okLevel and type(level) == "number" and ns.Clamp8(level) or 0
    ns.playerFactionCode = ns.GetFactionCode("player")
end

function ns.RememberHostilePlayerTarget(metadata)
    local previousTarget = nil
    local previousIndex = nil
    for i = 1, #ns.hostilePlayerTargetHistory do
        if ns.hostilePlayerTargetHistory[i].guidHash == metadata.guidHash then
            previousTarget = ns.hostilePlayerTargetHistory[i]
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
        table.remove(ns.hostilePlayerTargetHistory, previousIndex)
    elseif #ns.hostilePlayerTargetHistory >= ns.HOSTILE_TARGET_HISTORY_CAPACITY then
        table.remove(ns.hostilePlayerTargetHistory, 1)
    end
    table.insert(ns.hostilePlayerTargetHistory, rememberedTarget)
    ns.lastHostilePlayerTargetMetadata = rememberedTarget
end

function ns.RefreshTargetMetadata()
    if ns.isInInstance then return end
    local okGUID, guid = pcall(UnitGUID, "target")
    local okPlayer, isPlayer = pcall(UnitIsPlayer, "target")
    local okClass, _, classFile = pcall(UnitClass, "target")
    local okLevel, level = pcall(UnitLevel, "target")

    ns.targetMetadata = {
        guidHash = okGUID and ns.HashGUID(guid) or 0,
        classID = okPlayer and isPlayer and okClass and (ns.CLASS_IDS[classFile] or 0) or 0,
        level = okLevel and type(level) == "number" and ns.Clamp8(level) or 0,
        factionCode = okPlayer and isPlayer and ns.GetFactionCode("target") or 0,
        isPlayer = okPlayer and isPlayer == true
    }

    local okCanAttack, canAttack = pcall(UnitCanAttack, "player", "target")
    if ns.IsInCombat() and ns.targetMetadata.isPlayer and okCanAttack and canAttack and
        ns.targetMetadata.guidHash ~= 0 then
        ns.RememberHostilePlayerTarget(ns.targetMetadata)
    end
end

