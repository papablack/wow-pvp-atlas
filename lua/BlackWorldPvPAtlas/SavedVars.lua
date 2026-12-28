local _, ns = ...

-- Touch the last_modified timestamp so the Electron app can detect new data to sync.
local function TouchLastModified()
    ns.db.last_modified = time()
end

function ns.SaveDeath(targetMetadata, positionSnapshot)
    if not ns.settings or not ns.settings.saveDeathKillLocations then return end
    local entry = {
        timestamp = time(),
        eventType = "death",
        mapID = positionSnapshot and positionSnapshot.mapID or nil,
        x = positionSnapshot and positionSnapshot.x or nil,
        y = positionSnapshot and positionSnapshot.y or nil,
        continentCode = positionSnapshot and positionSnapshot.continentCode or nil,
        continentX = positionSnapshot and positionSnapshot.continentX or nil,
        continentY = positionSnapshot and positionSnapshot.continentY or nil,
        target = targetMetadata and {
            guidHash = targetMetadata.guidHash,
            classID = targetMetadata.classID,
            level = targetMetadata.level,
            factionCode = targetMetadata.factionCode,
            isPlayer = targetMetadata.isPlayer,
        } or nil,
    }
    table.insert(ns.db.deaths, entry)
    if #ns.db.deaths > 500 then table.remove(ns.db.deaths, 1) end
    TouchLastModified()
end

function ns.SaveKill(targetMetadata, positionSnapshot)
    if not ns.settings or not ns.settings.saveDeathKillLocations then return end
    local entry = {
        timestamp = time(),
        eventType = "kill",
        mapID = positionSnapshot and positionSnapshot.mapID or nil,
        x = positionSnapshot and positionSnapshot.x or nil,
        y = positionSnapshot and positionSnapshot.y or nil,
        continentCode = positionSnapshot and positionSnapshot.continentCode or nil,
        continentX = positionSnapshot and positionSnapshot.continentX or nil,
        continentY = positionSnapshot and positionSnapshot.continentY or nil,
        target = targetMetadata and {
            guidHash = targetMetadata.guidHash,
            classID = targetMetadata.classID,
            level = targetMetadata.level,
            factionCode = targetMetadata.factionCode,
            isPlayer = targetMetadata.isPlayer,
        } or nil,
    }
    table.insert(ns.db.kills, entry)
    if #ns.db.kills > 500 then table.remove(ns.db.kills, 1) end
    TouchLastModified()
end

function ns.GetLastModified()
    return ns.db.last_modified or 0
end

function ns.GetLastPosition()
    return ns.db.last_position
end