local _, ns = ...

local PANEL_NAME = "BlackWorldPvPAtlasOptions"

-- Create the options panel frame
local panel = CreateFrame("Frame", PANEL_NAME, UIParent)
panel.name = "Black World PvP Atlas"

-- Title text
local title = panel:CreateFontString(nil, "ARTWORK", "GameFontNormalLarge")
title:SetPoint("TOPLEFT", 16, -16)
title:SetText("Black World PvP Atlas")

-- Subtitle / version text
local subTitle = panel:CreateFontString(nil, "ARTWORK", "GameFontHighlightSmall")
subTitle:SetPoint("TOPLEFT", title, "BOTTOMLEFT", 0, -8)
subTitle:SetText("v" .. ns.VERSION .. " — Pixel Bridge settings")

-- Pixel tracking checkbox
local pixelCheckbox = CreateFrame("CheckButton", PANEL_NAME .. "PixelTracking", panel, "InterfaceOptionsCheckButtonTemplate")
pixelCheckbox:SetPoint("TOPLEFT", subTitle, "BOTTOMLEFT", 0, -16)
_G[pixelCheckbox:GetName() .. "Text"]:SetText("Enable Pixel Tracking (draws pixels on screen)")

pixelCheckbox:SetScript("OnClick", function(self)
    local checked = self:GetChecked()
    ns.settings.pixelTrackingEnabled = checked or false
    if checked then
        if not ns.IsInCombat() and not ns.isInInstance then
            ns.CreateSafePixelFrame()
        end
    else
        ns.HidePixelFrame()
    end
end)

-- Save death/kill locations checkbox
local saveCheckbox = CreateFrame("CheckButton", PANEL_NAME .. "SaveLocations", panel, "InterfaceOptionsCheckButtonTemplate")
saveCheckbox:SetPoint("TOPLEFT", pixelCheckbox, "BOTTOMLEFT", 0, -10)
_G[saveCheckbox:GetName() .. "Text"]:SetText("Save Death/Kill Locations to SavedVariables")

saveCheckbox:SetScript("OnClick", function(self)
    ns.settings.saveDeathKillLocations = self:GetChecked() or false
end)

-- Initialize checkbox states from saved settings
panel:SetScript("OnShow", function(self)
    pixelCheckbox:SetChecked(ns.settings.pixelTrackingEnabled == true)
    saveCheckbox:SetChecked(ns.settings.saveDeathKillLocations == true)
end)

-- Register with Blizzard's Interface Options (modern Settings API first, legacy fallback)
if Settings and Settings.RegisterCanvasLayoutCategory then
    local category = Settings.RegisterCanvasLayoutCategory(panel, panel.name, panel.name)
    category.ID = PANEL_NAME
    Settings.RegisterAddOnCategory(category)
    ns.optionsCategory = category
elseif InterfaceOptions_AddCategory then
    InterfaceOptions_AddCategory(panel)
end