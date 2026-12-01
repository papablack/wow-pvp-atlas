# Azeroth World PvP Atlas

> **Track World PvP in real-time on your desktop** — An interactive Azeroth map with live player positioning, territory control visualization, and comprehensive PvP kill/death tracking for World of Warcraft (Classic/Vanilla).

![Azeroth World PvP Atlas](docs/screenshot-main.png)

---

## 🎮 What is this?

**Azeroth World PvP Atlas** is a desktop application that brings World PvP to life on your second monitor. See real-time player positions, territory control zones, and track every kill and death across Azeroth — all overlayed on authentic WoW minimap textures.

### ✨ Key Features

| Feature | Description |
|---------|-------------|
| 🗺️ **Interactive Map** | Pan, zoom, and explore Kalimdor & Eastern Kingdoms on authentic WoW minimap textures |
| 📍 **Live Position** | See your character's real-time location via WoW addon (Pixel Bridge or Chat Log) |
| ⚔️ **PvP Tracker** | Log every kill & death with zone, level, class, faction, honor gained |
| 🏷️ **Territory Control** | See Alliance/Horde/Contested territory colors overlayed on the map |
| 🔍 **Smart Filters** | Filter by zone, level range, class, faction, hotspots only |
| 📊 **Stats Dashboard** | K/D ratio, honorable kills, favorite zones, class breakdowns, 30-day timeline |
| 💾 **Data Persistence** | All data saved locally — survives app restarts |
| 🎮 **Simulation Mode** | Test with 50 random events for demo purposes |

---

## 📥 Installation

### Option 1: Download Installer (Recommended)

| Platform | Download |
|----------|----------|
| Windows | [Download `.exe` installer](https://github.com/your-repo/releases/latest) |
| macOS | [Download `.dmg`](https://github.com/your-repo/releases/latest) |
| Linux | [Download `.AppImage`](https://github.com/your-repo/releases/latest) |

> **Note:** Replace `your-repo` with the actual GitHub repository URL

### Option 2: From Source (Developers)
```bash
# Clone repository
 git clone https://github.com/your-repo/azeroth-world-pvp-atlas.git
 cd azeroth-world-pvp-atlas

# Install dependencies
 npm install

# Development mode (Angular + Electron hot reload)
 npm run electron:dev
 # Electron DevTools open automatically in this mode.

# Production build
 npm run electron:build

# Create installer
 npm run electron:dist
```

---

## 🎯 Quick Start

### 1. Install the WoW Addon (Required for Live Tracking)

1. Copy the `lua/` folder to your WoW AddOns directory:
   ```
   # Windows
   %USERPROFILE%\Documents\WoW\Interface\AddOns\AzerothWorldPvPAtlas\

   # macOS
   ~/Documents/WoW/Interface/AddOns/AzerothWorldPvPAtlas/

   # Linux (Lutris/Steam)
   ~/.local/share/lutris/runners/wine/lutris-*/drive_c/Users/.../Documents/WoW/Interface/AddOns/AzerothWorldPvPAtlas/
   ```

2. Enable in WoW:
   - Open **AddOns** menu at character select
   - Check **Azeroth World PvP Atlas**
   - Enter game

3. Enable tracking:
   ```
   /atlas pixel on    # Real-time (5 FPS) - requires screen capture permission
   /atlas chatlog on  # Chat log method (1 FPS) - run /chatlog in-game first
   ```

### 2. Launch the App

- **Development:** `npm run electron:dev`
- **Production:** Run the installed `.exe` / `.dmg` / `.AppImage`

### 3. Start Tracking

1. Click **⚔ PvP Events** button in toolbar (top-right)
2. Click **⚔ PvP Events** toggle to open the panel
3. Watch kills/deaths appear in real-time!

---

## 🖥️ Interface Guide

### Main Map
| Action | Control |
|--------|---------|
| Pan | Click + drag |
| Zoom | Mouse wheel / + - buttons |
| Reset View | **Reset** button |
| Switch Continent | **All Azeroth / Kalimdor / Eastern Kingdoms** buttons |

### PvP Events Panel (Right Sidebar)
| Feature | How to Use |
|---------|------------|
| Open/Close | Click **⚔ PvP Events** button in toolbar |
| Filter Events | Use zone dropdown, class checkboxes, faction toggles, level sliders |
| Sort | Click column headers (Type, Time, Zone, Victim, Opponent, Level, Honor) |
| View Details | Click any event row |
| Export Data | 📤 button → saves JSON |
| Import Data | 📥 button → loads JSON |
| Simulate Events | 🎲 button (generates 50 random events) |
| Clear All | 🗑 button (with confirmation) |

### Event Detail Modal
Click any event row to see:
- **Victim & Opponent**: Name, class (with icon), level, faction, realm, guild
- **Location**: Zone, sub-zone, continent
- **Combat Info**: Honor gained, honorable/dishonorable status, group event
- **Meta**: Timestamp, source (pixel/chatlog/simulation)

---

## ⚙️ Settings & Configuration

### Live Tracking Settings
Access via **PvP Events** panel → filters gear icon (if available) or config file:

| Setting | Default | Description |
|---------|---------|-------------|
| Tracking Method | `auto` | `auto` (prefers pixel), `pixel`, `chatlog`, `manual` |
| Fallback to Chat Log | `true` | Auto-switch if pixel bridge fails |
| Pixel Capture Interval | `200ms` | Capture frequency (5 FPS default) |
| Chat Log Poll Interval | `1000ms` | How often to check chat log |
| Color Tolerance | `2` | Pixel color matching tolerance |
| Confidence Threshold | `0.95` | Minimum confidence for valid position |

*Settings saved automatically to Electron store. Config file: `~/Library/Application Support/azeroth-world-pvp-atlas/config.json` (macOS) or `%APPDATA%/azeroth-world-pvp-atlas/config.json` (Windows).

---

## 🔧 Troubleshooting

### Live Tracking Not Working?

| Issue | Solution |
|-------|----------|
| **"WoW window not found"** | Make sure WoW is running in **Windowed** or **Borderless Windowed** mode (not Fullscreen) |
| **Pixel Bridge: "No suitable window source"** | Enable **Screen Recording** permission for the app (macOS: System Settings → Privacy & Security → Screen Recording) |
| **Chat Log: "Chat log not found"** | Run `/chatlog` in-game first, then verify `Logs/WoWChatLog.txt` exists |
| **Position jumps / inaccurate** | Increase **Color Tolerance** (default 2), ensure WoW UI scale is 1.0 |
| **High CPU usage** | Increase **Capture Interval** (try 500ms), close other apps |
| **App won't start** | Ensure WoW is running before launching app; try `npm run electron:build` then run the built executable |

### Data Issues
| Issue | Solution |
|-------|----------|
| **Events not saving** | Check write permissions for app data folder |
| **Events not loading** | Delete `~/Library/Application Support/azeroth-world-pvp-atlas/` (macOS) or `%APPDATA%/azeroth-world-pvp-atlas/` (Windows) to reset |
| **Import fails** | Ensure JSON file was exported from same app version |

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `+/-` / Mouse Wheel | Zoom in/out |
| `R` | Reset camera |
| `Escape` | Close modal / close panel |
| `Ctrl/Cmd + F` | Focus search (in toolbar) |

---

## 📦 Data & Privacy

- **All data stored locally** — nothing leaves your computer
- **No telemetry, no analytics, no accounts**
- **Data location:**
  - Windows: `%APPDATA%/azeroth-world-pvp-atlas/`
  - macOS: `~/Library/Application Support/azeroth-world-pvp-atlas/`
  - Linux: `~/.config/azeroth-world-pvp-atlas/`
- **Export/Import** your data anytime via the panel buttons

---

## 🤝 Contributing

Found a bug? Want a feature?

1. Check [existing issues](https://github.com/your-repo/issues)
2. Create new issue with:
   - **Bug:** Steps to reproduce, screenshots, OS/WoW version
   - **Feature:** Use case, mockups if UI-related
3. PRs welcome! Follow existing code style.

---

## 📜 License

MIT License — See [LICENSE](LICENSE) file for details.

---

## 🙏 Acknowledgments

- **WoW Community** for inspiration and testing
- **Leaflet.js** for the mapping library
- **Angular** & **Electron** teams for the framework
- **WoW Community** for minimap texture extraction methods

---

## 🔗 Links

- **GitHub Repository:** https://github.com/your-repo/azeroth-world-pvp-atlas
- **Releases/Downloads:** https://github.com/your-repo/releases
- **Issues/Bug Reports:** https://github.com/your-repo/issues
- **WoW Addon (CurseForge):** https://www.curseforge.com/wow/addons/azeroth-world-pvp-atlas
- **Discord Community:** https://discord.gg/your-invite

---

> **Built with ❤️ for the WoW PvP community**
>
> *Azeroth World PvP Atlas is not affiliated with Blizzard Entertainment. World of Warcraft® and Blizzard Entertainment® are trademarks or registered trademarks of Blizzard Entertainment, Inc.*
