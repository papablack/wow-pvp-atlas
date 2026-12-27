local _, ns = ...

local function HideCombatLogDisabledAlert()
    ns.pendingCombatLogAlert = false
    ns.combatLogAlertShown = false
    if type(StaticPopup_Hide) == "function" then
        pcall(StaticPopup_Hide, "BLACKWORLD_PVP_ATLAS_COMBAT_LOG_DISABLED")
    end
end
ns.HideCombatLogDisabledAlert = HideCombatLogDisabledAlert

local function ShowCombatLogDisabledAlert()
    if ns.combatLogAlertShown then return end
    if ns.IsInCombat() then
        ns.pendingCombatLogAlert = true
        return
    end

    ns.pendingCombatLogAlert = false
    ns.combatLogAlertShown = true
    local popupID = "BLACKWORLD_PVP_ATLAS_COMBAT_LOG_DISABLED"
    if type(StaticPopupDialogs) == "table" and type(StaticPopup_Show) == "function" then
        StaticPopupDialogs[popupID] = {
            text = "World PvP Atlas needs WoW combat-log file logging to detect PvP deaths. Enable it now?",
            button1 = "Enable",
            button2 = "Later",
            OnAccept = function()
                if type(LoggingCombat) ~= "function" then
                    ns.Msg("LoggingCombat API is unavailable. Use /combatlog to enable logging.")
                    return
                end
                local okEnable, enableError = pcall(LoggingCombat, true)
                if not okEnable then
                    ns.Msg("Could not enable combat logging: " .. tostring(enableError))
                    return
                end
                ns.combatLogStatusCode = ns.GetCombatLogStatusCode()
                ns.combatLogStatusChecked = false
            end,
            timeout = 0,
            whileDead = true,
            hideOnEscape = true,
            preferredIndex = 3
        }

        local okShow, popup = pcall(StaticPopup_Show, popupID)
        if okShow and popup then return end
    end

    ns.Msg("WoW combat-log file logging is disabled. Type /combatlog to enable it.")
end
ns.ShowCombatLogDisabledAlert = ShowCombatLogDisabledAlert

function ns.RefreshCombatLogStatus(forceMessage)
    local nextStatusCode = ns.GetCombatLogStatusCode()
    if ns.combatLogStatusChecked and nextStatusCode == ns.combatLogStatusCode and not forceMessage then return end

    ns.combatLogStatusCode = nextStatusCode
    ns.combatLogStatusChecked = true
    if ns.combatLogStatusCode == 2 then
        ns.HideCombatLogDisabledAlert()
        ns.Msg("WoW combat-log file logging is enabled.")
    elseif ns.combatLogStatusCode == 1 then
        ns.Msg("WoW combat-log file logging is disabled. Type /combatlog to enable it.")
        ns.ShowCombatLogDisabledAlert()
    else
        ns.Msg("Could not read WoW combat-log status.")
    end
end

function ns.EnsureCombatLogEnabled()
    if ns.GetCombatLogStatusCode() == 2 then
        ns.RefreshCombatLogStatus()
        return
    end

    if type(LoggingCombat) ~= "function" then
        ns.RefreshCombatLogStatus(true)
        return
    end

    local okEnable, enableError = pcall(LoggingCombat, true)
    if not okEnable then
        ns.combatLogStatusCode = ns.GetCombatLogStatusCode()
        ns.combatLogStatusChecked = true
        ns.Msg("Could not automatically enable combat logging. Use /combatlog. " .. tostring(enableError))
        if ns.combatLogStatusCode == 1 then
            ns.ShowCombatLogDisabledAlert()
        end
        return
    end

    ns.RefreshCombatLogStatus(true)
end

function ns.ScanCombatLogQueue()
    if #ns.pendingCombatLogEvents == 0 then return end

    local processed = 0
    for i = #ns.pendingCombatLogEvents, 1, -1 do
        local entry = ns.pendingCombatLogEvents[i]
        if entry.event == "CHAT_MSG_COMBAT_HOSTILE_DEATH" then
            if ns.IsPlayerKillMessage(entry.message) then
                ns.SaveKill(entry.targetMetadata, entry.positionSnapshot)
                ns.Msg("PvP kill recorded via combat-log scan: " .. tostring(entry.message))
            end
        end
        table.remove(ns.pendingCombatLogEvents, i)
        processed = processed + 1
    end

    if processed > 0 then
        ns.Msg("Combat-log scan processed " .. processed .. " event(s).")
    end
end