local _, ns = ...

SLASH_BLACKWORLDATLAS1 = "/blackatlas"
SlashCmdList["BLACKWORLDATLAS"] = function(msg)
    local cmd = (msg or ""):match("^%S+")
    cmd = (cmd or ""):lower()

    if cmd == "test" then
        ns.UpdatePixels()
        ns.Msg("Updated position and player identity pixels.")
    elseif cmd == "reset" then
        ns.UpdatePixels()
        ns.Msg("Refreshed position and player identity pixels.")
    elseif cmd == "toggle" then
        ns.settings.pixelTrackingEnabled = not ns.settings.pixelTrackingEnabled
        local state = ns.settings.pixelTrackingEnabled and "enabled" or "disabled"
        ns.Msg("Pixel tracking " .. state .. ".")
        if ns.settings.pixelTrackingEnabled and not ns.IsInCombat() and not ns.isInInstance then
            ns.CreateSafePixelFrame()
        elseif not ns.settings.pixelTrackingEnabled then
            ns.HidePixelFrame()
        end
    elseif cmd == "status" then
        local pixelState = ns.settings.pixelTrackingEnabled and "enabled" or "disabled"
        local saveState = ns.settings.saveDeathKillLocations and "enabled" or "disabled"
        local deaths = #ns.db.deaths
        local kills = #ns.db.kills
        ns.Msg("Status — pixels: " .. pixelState ..
            ", save-deaths/kills: " .. saveState ..
            ", db deaths: " .. deaths .. ", db kills: " .. kills)
    elseif cmd == "browser" or cmd == "bb" then
        ns.ToggleBrowserFrame()
    else
        ns.Msg("v" .. ns.VERSION .. " pixel bridge. (/blackatlas test, /blackatlas reset, " ..
            "/blackatlas toggle, /blackatlas status, /blackatlas browser)")
    end
end