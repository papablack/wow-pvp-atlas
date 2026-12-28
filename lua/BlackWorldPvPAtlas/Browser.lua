local _, ns = ...

local floor = math.floor

-- UI state
ns.browserFrame = nil
ns.browserScrollChild = nil
ns.browserEntries = {}
ns.browserSelectedIndex = 0
ns.browserFilter = "all"

-- Class colors for display
local CLASS_COLORS = {
    [1] = "|cffc79c6e", [2] = "|cfff58cba", [3] = "|cffabd473", [4] = "|cfffff569",
    [5] = "|cffffffff", [6] = "|cff0070de", [7] = "|cff69ccf0", [8] = "|cff9482c9",
    [9] = "|cffff7d0a", [10] = "|cffc41f3b", [11] = "|cff00ff96", [12] = "|cffa330c9",
    [0] = "|cff808080",
}

local CLASS_NAMES = {
    [1] = "Warrior", [2] = "Paladin", [3] = "Hunter", [4] = "Rogue",
    [5] = "Priest", [6] = "Shaman", [7] = "Mage", [8] = "Warlock",
    [9] = "Druid", [10] = "Death Knight", [11] = "Monk", [12] = "Demon Hunter",
    [0] = "Unknown"
}

local FACTION_NAMES = {
    [1] = "Alliance",
    [2] = "Horde",
    [0] = "Contested"
}

local function FormatTimestamp(timestamp)
    if not timestamp then return "—" end
    local ok, date = pcall(date, "%H:%M:%S", timestamp)
    if ok and date then return date end
    return tostring(timestamp)
end

local function GetClassColor(classID)
    return CLASS_COLORS[classID or 0] or CLASS_COLORS[0]
end

local function GetFactionName(factionCode)
    return FACTION_NAMES[factionCode or 0] or FACTION_NAMES[0]
end

local function GetClassName(classID)
    return CLASS_NAMES[classID or 0] or CLASS_NAMES[0]
end

function ns.CreateBrowserFrame()
    if ns.browserFrame then
        ns.browserFrame:Show()
        ns.RefreshBrowserList()
        return
    end

    local ok, frame = pcall(CreateFrame, "Frame", "BlackWorldPvPAtlasBrowser", UIParent)
    if not ok or not frame then return end

    frame:SetSize(600, 450)
    frame:SetPoint("CENTER", UIParent, "CENTER", 0, 0)
    frame:SetFrameStrata("HIGH")
    frame:SetFrameLevel(100)
    frame:SetMovable(true)
    frame:EnableMouse(true)
    frame:SetClampedToScreen(true)
    frame:SetScript("OnMouseDown", function(self) self:StartMoving() end)
    frame:SetScript("OnMouseUp", function(self) self:StopMovingOrSizing() end)

    -- Background texture (replaces SetBackdrop bgFile)
    local bg = frame:CreateTexture(nil, "BACKGROUND")
    bg:SetAllPoints(true)
    bg:SetColorTexture(0.05, 0.06, 0.09, 0.95)

    -- Border textures (replaces SetBackdrop edgeFile) -- draw 4 edge lines + corners
    local edgeSize = 16
    local inset = 8

    -- Top edge
    local topEdge = frame:CreateTexture(nil, "BORDER")
    topEdge:SetPoint("TOPLEFT", frame, "TOPLEFT", inset, -inset)
    topEdge:SetPoint("TOPRIGHT", frame, "TOPRIGHT", -inset, -inset)
    topEdge:SetHeight(edgeSize)
    topEdge:SetTexture("Interface\\DialogFrame\\UI-DialogBox-Border")
    topEdge:SetTexCoord(0.31, 0.67, 0, 0.63)

    -- Bottom edge
    local bottomEdge = frame:CreateTexture(nil, "BORDER")
    bottomEdge:SetPoint("BOTTOMLEFT", frame, "BOTTOMLEFT", inset, inset)
    bottomEdge:SetPoint("BOTTOMRIGHT", frame, "BOTTOMRIGHT", -inset, inset)
    bottomEdge:SetHeight(edgeSize)
    bottomEdge:SetTexture("Interface\\DialogFrame\\UI-DialogBox-Border")
    bottomEdge:SetTexCoord(0.31, 0.67, 0.37, 1.0)

    -- Left edge
    local leftEdge = frame:CreateTexture(nil, "BORDER")
    leftEdge:SetPoint("TOPLEFT", frame, "TOPLEFT", -inset, -inset)
    leftEdge:SetPoint("BOTTOMLEFT", frame, "BOTTOMLEFT", -inset, inset)
    leftEdge:SetWidth(edgeSize)
    leftEdge:SetTexture("Interface\\DialogFrame\\UI-DialogBox-Border")
    leftEdge:SetTexCoord(0.21, 0.27, 0.27, 0.73)

    -- Right edge
    local rightEdge = frame:CreateTexture(nil, "BORDER")
    rightEdge:SetPoint("TOPRIGHT", frame, "TOPRIGHT", inset, -inset)
    rightEdge:SetPoint("BOTTOMRIGHT", frame, "BOTTOMRIGHT", inset, inset)
    rightEdge:SetWidth(edgeSize)
    rightEdge:SetTexture("Interface\\DialogFrame\\UI-DialogBox-Border")
    rightEdge:SetTexCoord(0.77, 0.83, 0.27, 0.73)

    -- Corners
    local tlCorner = frame:CreateTexture(nil, "BORDER")
    tlCorner:SetPoint("TOPLEFT", frame, "TOPLEFT", -inset, -inset)
    tlCorner:SetSize(32, 32)
    tlCorner:SetTexture("Interface\\DialogFrame\\UI-DialogBox-Border")
    tlCorner:SetTexCoord(0.21, 0.31, 0, 0.27)

    local trCorner = frame:CreateTexture(nil, "BORDER")
    trCorner:SetPoint("TOPRIGHT", frame, "TOPRIGHT", inset, -inset)
    trCorner:SetSize(32, 32)
    trCorner:SetTexture("Interface\\DialogFrame\\UI-DialogBox-Border")
    trCorner:SetTexCoord(0.73, 0.83, 0, 0.27)

    local blCorner = frame:CreateTexture(nil, "BORDER")
    blCorner:SetPoint("BOTTOMLEFT", frame, "BOTTOMLEFT", -inset, inset)
    blCorner:SetSize(32, 32)
    blCorner:SetTexture("Interface\\DialogFrame\\UI-DialogBox-Border")
    blCorner:SetTexCoord(0.21, 0.31, 0.73, 1.0)

    local brCorner = frame:CreateTexture(nil, "BORDER")
    brCorner:SetPoint("BOTTOMRIGHT", frame, "BOTTOMRIGHT", inset, inset)
    brCorner:SetSize(32, 32)
    brCorner:SetTexture("Interface\\DialogFrame\\UI-DialogBox-Border")
    brCorner:SetTexCoord(0.73, 0.83, 0.73, 1.0)

    local title = frame:CreateFontString(nil, "OVERLAY", "GameFontNormalLarge")
    title:SetPoint("TOP", 0, -16)
    title:SetText("|cfff3cf7aWorld PvP Atlas — Battle Log|r")

    local closeBtn = CreateFrame("Button", nil, frame, "UIPanelButtonTemplate")
    closeBtn:SetSize(70, 22)
    closeBtn:SetPoint("TOPRIGHT", -16, -16)
    closeBtn:SetText("Close")
    closeBtn:SetScript("OnClick", function() ns.HideBrowserFrame() end)

    local filterY = -50
    local filterBtnWidth = 80

    local allBtn = CreateFrame("Button", nil, frame, "UIPanelButtonTemplate")
    allBtn:SetSize(filterBtnWidth, 22)
    allBtn:SetPoint("TOPLEFT", 16, filterY)
    allBtn:SetText("All")
    allBtn:SetScript("OnClick", function()
        ns.browserFilter = "all"
        ns.RefreshBrowserList()
    end)

    local killBtn = CreateFrame("Button", nil, frame, "UIPanelButtonTemplate")
    killBtn:SetSize(filterBtnWidth, 22)
    killBtn:SetPoint("TOPLEFT", allBtn, "TOPRIGHT", 8, 0)
    killBtn:SetText("Kills")
    killBtn:SetScript("OnClick", function()
        ns.browserFilter = "kill"
        ns.RefreshBrowserList()
    end)

    local deathBtn = CreateFrame("Button", nil, frame, "UIPanelButtonTemplate")
    deathBtn:SetSize(filterBtnWidth, 22)
    deathBtn:SetPoint("TOPLEFT", killBtn, "TOPRIGHT", 8, 0)
    deathBtn:SetText("Deaths")
    deathBtn:SetScript("OnClick", function()
        ns.browserFilter = "death"
        ns.RefreshBrowserList()
    end)

    local scrollFrame = CreateFrame("ScrollFrame", nil, frame, "UIPanelScrollFrameTemplate")
    scrollFrame:SetPoint("TOPLEFT", 16, filterY - 40)
    scrollFrame:SetPoint("BOTTOMRIGHT", -32, 16)

    local scrollChild = CreateFrame("Frame", nil, scrollFrame)
    scrollChild:SetSize(1, 1)
    scrollFrame:SetScrollChild(scrollChild)
    ns.browserScrollChild = scrollChild

    ns.browserEntryPool = {}
    ns.browserEntryHeight = 46

    ns.browserFrame = frame
    ns.browserScrollFrame = scrollFrame

    ns.RefreshBrowserFilterButtons = function()
        allBtn:Enable()
        killBtn:Enable()
        deathBtn:Enable()
        if ns.browserFilter == "all" then allBtn:Disable() end
        if ns.browserFilter == "kill" then killBtn:Disable() end
        if ns.browserFilter == "death" then deathBtn:Disable() end
    end

    ns.RefreshBrowserFilterButtons()
    ns.RefreshBrowserList()
end

function ns.HideBrowserFrame()
    if ns.browserFrame then
        ns.browserFrame:Hide()
    end
end

function ns.ToggleBrowserFrame()
    if ns.browserFrame and ns.browserFrame:IsShown() then
        ns.HideBrowserFrame()
    else
        ns.CreateBrowserFrame()
    end
end

function ns.RefreshBrowserList()
    if not ns.browserScrollChild then return end

    for _, entry in ipairs(ns.browserEntryPool) do
        entry:Hide()
    end
    ns.browserEntryPool = {}
    ns.browserEntries = {}

    local db = ns.db
    if not db then return end

    local allEvents = {}

    if db.deaths then
        for i, entry in ipairs(db.deaths) do
            table.insert(allEvents, {
                type = "death",
                index = i,
                timestamp = entry.timestamp,
                mapID = entry.mapID,
                x = entry.x,
                y = entry.y,
                continentCode = entry.continentCode,
                continentX = entry.continentX,
                continentY = entry.continentY,
                target = entry.target
            })
        end
    end

    if db.kills then
        for i, entry in ipairs(db.kills) do
            table.insert(allEvents, {
                type = "kill",
                index = i,
                timestamp = entry.timestamp,
                mapID = entry.mapID,
                x = entry.x,
                y = entry.y,
                continentCode = entry.continentCode,
                continentX = entry.continentX,
                continentY = entry.continentY,
                target = entry.target
            })
        end
    end

    table.sort(allEvents, function(a, b)
        return (a.timestamp or 0) > (b.timestamp or 0)
    end)

    local filteredEvents = {}
    for _, event in ipairs(allEvents) do
        if ns.browserFilter == "all" or event.type == ns.browserFilter then
            table.insert(filteredEvents, event)
        end
    end

    ns.browserEntries = filteredEvents

    local yOffset = 0
    local entryWidth = 540

    for _, event in ipairs(filteredEvents) do
        local entry = table.remove(ns.browserEntryPool) or CreateFrame("Frame", nil, ns.browserScrollChild)
        entry:SetSize(entryWidth, ns.browserEntryHeight)
        entry:SetPoint("TOPLEFT", 0, -yOffset)

        if not entry.bg then
            entry.bg = entry:CreateTexture(nil, "BACKGROUND")
            entry.bg:SetAllPoints(true)
            entry.bg:SetColorTexture(0.1, 0.12, 0.16, 0.8)
        end

        if not entry.typeIcon then
            entry.typeIcon = entry:CreateFontString(nil, "OVERLAY", "GameFontNormal")
            entry.typeIcon:SetPoint("TOPLEFT", 8, -8)
            entry.typeIcon:SetTextHeight(12)
        end

        local typeColor = event.type == "kill" and "|cff22c55e" or "|cffef4444"
        local typeIcon = event.type == "kill" and "⚔" or "💀"
        entry.typeIcon:SetText(typeColor .. typeIcon .. "|r  " .. typeColor .. event.type:upper() .. "|r")

        if not entry.timeText then
            entry.timeText = entry:CreateFontString(nil, "OVERLAY", "GameFontNormalSmall")
            entry.timeText:SetPoint("TOPRIGHT", -8, -8)
            entry.timeText:SetTextHeight(10)
        end
        entry.timeText:SetText(FormatTimestamp(event.timestamp))

        local target = event.target
        local classID = target and target.classID or 0
        local classColor = GetClassColor(classID)
        local className = GetClassName(classID)
        local factionCode = target and target.factionCode or 0
        local factionName = GetFactionName(factionCode)
        local level = target and target.level or 0

        if not entry.targetText then
            entry.targetText = entry:CreateFontString(nil, "OVERLAY", "GameFontNormal")
            entry.targetText:SetPoint("TOPLEFT", 8, -24)
            entry.targetText:SetTextHeight(12)
            entry.targetText:SetWidth(entryWidth - 16)
            entry.targetText:SetJustifyH("LEFT")
        end

        local targetDisplay
        if target and target.guidHash and target.guidHash ~= 0 then
            targetDisplay = classColor .. className .. "|r |cffcbd5e1Lv" .. level .. "|r  " .. factionName
        else
            targetDisplay = "|cff808080Unknown|r |cffcbd5e1Lv?" .. "|r  " .. factionName
        end
        entry.targetText:SetText(targetDisplay)

        if not entry.posText then
            entry.posText = entry:CreateFontString(nil, "OVERLAY", "GameFontNormalSmall")
            entry.posText:SetPoint("BOTTOMLEFT", 8, 8)
            entry.posText:SetTextHeight(10)
            entry.posText:SetWidth(entryWidth - 16)
            entry.posText:SetJustifyH("LEFT")
        end

        local posDisplay
        if event.x and event.y then
            posDisplay = string.format("|cffc89b3cMap %s|r |cffcbd5e1(%.1f, %.1f)|r",
                tostring(event.mapID or "?"),
                (event.x or 0) * 100,
                (event.y or 0) * 100)
        else
            posDisplay = "|cff808080Position unknown|r"
        end
        entry.posText:SetText(posDisplay)

        entry:Show()
        table.insert(ns.browserEntryPool, entry)
        yOffset = yOffset + ns.browserEntryHeight
    end

    ns.browserScrollChild:SetSize(entryWidth, math.max(1, yOffset))

    ns.RefreshBrowserFilterButtons()
end

SLASH_BLACKWORLDATLASBROWSER1 = "/blackatlasbrowser"
SLASH_BLACKWORLDATLASBROWSER2 = "/bb"
SlashCmdList["BLACKWORLDATLASBROWSER"] = function(msg)
    ns.ToggleBrowserFrame()
end