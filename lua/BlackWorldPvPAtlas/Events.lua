local _, ns = ...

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
    if ns.isInInstance and event ~= "PLAYER_ENTERING_WORLD" and event ~= "ZONE_CHANGED"
        and event ~= "ZONE_CHANGED_NEW_AREA" and event ~= "UPDATE_INSTANCE_INFO" then
        return
    end

    if event == "ADDON_LOADED" then
        local loadedAddon = ...
        if loadedAddon == ns.ADDON_NAME and not ns.startupMessageShown then
            ns.startupMessageShown = true
            local pixelState = ns.settings.pixelTrackingEnabled and "enabled" or "disabled"
            ns.Msg("v" .. ns.VERSION .. " loaded. Pixel tracking: " .. pixelState ..
                " (/blackatlas toggle, /blackatlas status)")
        end
    elseif event == "PLAYER_LOGIN" then
        ns.UpdatePvpInstanceStatus()
        ns.RefreshPlayerIdentity()
        ns.RefreshTargetMetadata()
        ns.EnsureCombatLogEnabled()
        if not ns.IsInCombat() and not ns.isInInstance then
            ns.CreateSafePixelFrame()
        end
    elseif event == "PLAYER_ENTERING_WORLD" then
        ns.UpdatePvpInstanceStatus()
        ns.RefreshPlayerIdentity()
        ns.RefreshTargetMetadata()
        ns.EnsureCombatLogEnabled()
        if not ns.IsInCombat() and not ns.isInInstance then
            ns.CreateSafePixelFrame()
        elseif ns.isInInstance then
            ns.HidePixelFrame()
        end
    elseif event == "PLAYER_DEAD" then
        ns.deathPositionSnapshot = ns.CapturePositionSnapshot()
        ns.RefreshTargetMetadata()
        ns.RefreshCombatLogStatus(true)
        local deathTarget = ns.lastHostilePlayerTargetMetadata
        if not deathTarget and ns.targetMetadata.isPlayer then
            local okCanAttack, canAttack = pcall(UnitCanAttack, "player", "target")
            if okCanAttack and canAttack then
                deathTarget = ns.targetMetadata
            end
        end
        ns.deathTargetMetadata = {
            guidHash = deathTarget and deathTarget.guidHash or 0,
            classID = deathTarget and deathTarget.classID or 0,
            level = deathTarget and deathTarget.level or 0,
            factionCode = deathTarget and deathTarget.factionCode or 0,
            isPlayer = deathTarget and deathTarget.isPlayer or false
        }
        local deathPosition = ns.deathPositionSnapshot or ns.CapturePositionSnapshot()
        ns.SaveDeath(ns.deathTargetMetadata, deathPosition)
        ns.Msg("Death detected — saved to World PvP Atlas database.")
        ns.UpdatePixels()
    elseif event == "PLAYER_ALIVE" or event == "PLAYER_UNGHOST" then
        local okDead, isDead = pcall(UnitIsDeadOrGhost, "player")
        if okDead and not isDead then
            ns.playerDeathMessageShown = false
            ns.deathTargetMetadata = nil
            ns.lastKillTargetMetadata = nil
            ns.deathPositionSnapshot = nil
            ns.lastKillPositionSnapshot = nil
            ns.killPixelSnapshotHoldUntil = 0
            ns.lastHostilePlayerTargetMetadata = nil
        end
        ns.UpdatePixels()
    elseif event == "PLAYER_TARGET_CHANGED" then
        ns.RefreshTargetMetadata()
        ns.UpdatePixels()
    elseif event == "PLAYER_REGEN_DISABLED" then
        ns.lastHostilePlayerTargetMetadata = nil
        ns.hostilePlayerTargetHistory = {}
        ns.RefreshTargetMetadata()
    elseif event == "CHAT_MSG_COMBAT_HOSTILE_DEATH" then
        local message = ...
        ns.RefreshTargetMetadata()
        table.insert(ns.pendingCombatLogEvents, {
            event = "CHAT_MSG_COMBAT_HOSTILE_DEATH",
            message = message,
            timestamp = time(),
            targetMetadata = {
                guidHash = ns.targetMetadata.guidHash,
                classID = ns.targetMetadata.classID,
                level = ns.targetMetadata.level,
                factionCode = ns.targetMetadata.factionCode,
                isPlayer = ns.targetMetadata.isPlayer,
            },
            positionSnapshot = ns.CapturePositionSnapshot(),
        })
    elseif event == "UNIT_PET" then
        local unit = ...
        if unit == "player" then
            ns.RefreshPlayerIdentity()
        end
    elseif event == "PLAYER_REGEN_ENABLED" then
        if not ns.pixelFrame and not ns.isInInstance then
            ns.CreateSafePixelFrame()
        end
        if ns.pendingCombatLogAlert then
            ns.ShowCombatLogDisabledAlert()
        end
        ns.FlushPendingCombatMessages()
        ns.UpdatePixels()
    elseif event == "ZONE_CHANGED" or event == "ZONE_CHANGED_NEW_AREA" or
        event == "UPDATE_INSTANCE_INFO" then
        local wasInInstance = ns.isInInstance
        ns.UpdatePvpInstanceStatus()
        if not wasInInstance and ns.isInInstance then
            ns.HidePixelFrame()
        elseif wasInInstance and not ns.isInInstance then
            if not ns.IsInCombat() then
                ns.CreateSafePixelFrame()
            end
        end
        ns.UpdatePixels()
    else
        ns.UpdatePixels()
    end
end) end

if coreFrame then SafeSetScript(coreFrame, "OnUpdate", function(_, elapsed)
    if ns.isInInstance then return end

    elapsed = elapsed or 0
    ns.elapsedAcc = ns.elapsedAcc + elapsed
    ns.combatLogCheckElapsed = ns.combatLogCheckElapsed + elapsed
    ns.combatLogScanElapsed = (ns.combatLogScanElapsed or 0) + elapsed
    if ns.combatLogCheckElapsed >= 5 then
        ns.combatLogCheckElapsed = 0
        ns.RefreshCombatLogStatus()
    end
    if ns.combatLogScanElapsed >= 30 then
        ns.combatLogScanElapsed = 0
        ns.ScanCombatLogQueue()
    end
    if ns.settings.pixelTrackingEnabled and ns.elapsedAcc >= ns.PIXEL_INTERVAL then
        ns.elapsedAcc = 0
        ns.UpdatePixels()
    end
end) end