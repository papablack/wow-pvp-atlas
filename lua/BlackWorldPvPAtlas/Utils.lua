local _, ns = ...

local function GetFactionCode(unit)
    if type(UnitFactionGroup) ~= "function" then return 0 end
    local ok, localizedFaction, factionToken = pcall(UnitFactionGroup, unit)
    if not ok then return 0 end
    local faction = factionToken or localizedFaction
    if faction == "Alliance" or faction == _G.ALLIANCE then return 1 end
    if faction == "Horde" or faction == _G.HORDE then return 2 end
    return 0
end
ns.GetFactionCode = GetFactionCode

local function GetCombatLogStatusCode()
    if type(LoggingCombat) ~= "function" then return 0 end
    local ok, isLogging = pcall(LoggingCombat)
    if not ok then return 0 end
    return (isLogging == true or isLogging == 1) and 2 or 1
end
ns.GetCombatLogStatusCode = GetCombatLogStatusCode

local function WriteChatLogMessage(message)
    if DEFAULT_CHAT_FRAME and DEFAULT_CHAT_FRAME.AddMessage then
        local ok = pcall(DEFAULT_CHAT_FRAME.AddMessage, DEFAULT_CHAT_FRAME, message)
        if ok then return end
    end
    pcall(print, message)
end
ns.WriteChatLogMessage = WriteChatLogMessage

function ns.FlushPendingCombatMessages()
    if ns.IsInCombat() then return end
    for i = 1, #ns.pendingCombatMessages do
        ns.WriteChatLogMessage(ns.pendingCombatMessages[i])
    end
    ns.pendingCombatMessages = {}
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
ns.IsPlayerKillMessage = IsPlayerKillMessage