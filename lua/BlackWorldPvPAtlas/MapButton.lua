local _, ns = ...

local ICON_PATH = "Interface\\AddOns\\BlackWorldPvPAtlas\\atlas-icon.blp"
local MASK_PATH = "Interface\\CharacterFrame\\TempPortraitAlphaMask"

local function CreateWorldMapButton()
    if ns.worldMapButton then return end

    if not WorldMapFrame then return end

    local parent = WorldMapFrame
    local btn = CreateFrame("Button", "BlackWorldPvPAtlasMapButton", parent)
    if not btn then return end

    -- Round button like RareScanner's main button
    btn:SetSize(34, 34)
    btn:ClearAllPoints()
    -- Left side of WorldMapFrame header, stacked under other addon icons (like RareScanner)
    btn:SetPoint("TOPLEFT", parent, "TOPLEFT", 4, -4)
    btn:SetFrameStrata("DIALOG")
    btn:SetFrameLevel(500)
    btn:Show()

    -- Create circular mask texture (makes button round like RareScanner)
    local mask = btn:CreateMaskTexture()
    mask:SetTexture(MASK_PATH)
    mask:SetAllPoints(btn)

    -- Normal texture
    local normalTex = btn:CreateTexture(nil, "ARTWORK")
    normalTex:SetTexture(ICON_PATH)
    normalTex:SetSize(24, 24)
    normalTex:SetPoint("CENTER", btn, "CENTER", 0, 0)
    normalTex:AddMaskTexture(mask)
    btn:SetNormalTexture(normalTex)

    -- Pushed texture
    local pushedTex = btn:CreateTexture(nil, "ARTWORK")
    pushedTex:SetTexture(ICON_PATH)
    pushedTex:SetSize(22, 22)
    pushedTex:SetPoint("CENTER", btn, "CENTER", 0, 0)
    pushedTex:SetAlpha(0.8)
    pushedTex:AddMaskTexture(mask)
    btn:SetPushedTexture(pushedTex)

    -- Highlight texture
    local highlightTex = btn:CreateTexture(nil, "ARTWORK")
    highlightTex:SetTexture(ICON_PATH)
    highlightTex:SetSize(26, 26)
    highlightTex:SetPoint("CENTER", btn, "CENTER", 0, 0)
    highlightTex:SetAlpha(0.6)
    highlightTex:AddMaskTexture(mask)
    btn:SetHighlightTexture(highlightTex)

    -- Also add a glow ring around the button for visual polish
    local glow = btn:CreateTexture(nil, "OVERLAY")
    glow:SetTexture("Interface\\AddOns\\BlackWorldPvPAtlas\\atlas-icon.blp")
    glow:SetSize(34, 34)
    glow:SetPoint("CENTER", btn, "CENTER", 0, 0)
    glow:SetBlendMode("ADD")
    glow:SetAlpha(0.3)
    glow:AddMaskTexture(mask)
    btn.glow = glow

    btn:SetScript("OnClick", function()
        if type(ns.ToggleBrowserFrame) == "function" then
            ns.ToggleBrowserFrame()
        end
    end)

    btn:SetScript("OnEnter", function(self)
        if self.glow then self.glow:SetAlpha(0.8) end
        GameTooltip:SetOwner(self, "ANCHOR_BOTTOM")
        GameTooltip:SetText("Black World PvP Atlas", 1, 1, 1)
        GameTooltip:AddLine("Open battle browser to view saved kills and deaths.", 0.8, 0.8, 0.8, true)
        GameTooltip:Show()
    end)

    btn:SetScript("OnLeave", function()
        if btn.glow then btn.glow:SetAlpha(0.3) end
        GameTooltip:Hide()
    end)

    ns.worldMapButton = btn
end

-- Create once WorldMapFrame exists (matches RareScanner's RSWorldMap:OnLoad pattern)
local f = CreateFrame("Frame")
f:RegisterEvent("ADDON_LOADED")
f:SetScript("OnEvent", function(self, event, addonName)
    if event == "ADDON_LOADED" and addonName == "BlackWorldPvPAtlas" then
        CreateWorldMapButton()
        self:UnregisterEvent("ADDON_LOADED")
    end
end)