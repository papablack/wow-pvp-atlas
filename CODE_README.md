# Azeroth World PvP Atlas

An interactive desktop application for tracking World PvP in World of Warcraft (Classic/Vanilla). Built with Angular 19 + Electron, featuring real-time position tracking, minimap textures, and PvP kill/death logging.

## 🏗️ Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        Electron Main Process                       │
│  ┌─────────────┐  ┌──────────────┐  ┌────────────────────────┐  │
│  │ Window Mgmt │  │ IPC Handlers │  │ Live Tracking Bridges  │  │
│  │             │  │              │  │ • Pixel Bridge         │  │
│  │             │  │ • Store      │  │ • Chat Log Bridge      │  │
│  │             │  │ • Window     │  │ • WoW Window Detection │  │
│  │             │  │ • Dialogs    │  │ • WoW Path Detection   │  │
│  └─────────────┘  └──────────────┘  └────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                              │
                    IPC (contextBridge)
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Angular Renderer Process                      │
│  ┌─────────────┐  ┌──────────────┐  ┌────────────────────────┐  │
│  │   Map View  │  │  Toolbar     │  │  PvP Events Panel      │  │
│  │             │  │              │  │ • Filter Panel         │  │
│  │ • Leaflet   │  │ • View Switch│  │ • Event List           │  │
│  │ • Minimap   │  │ • Filters    │  │ • Detail Modal         │  │
│  │ • Zones     │  │ • Live Track │  │ • Stats Dashboard      │  │
│  └─────────────┘  └──────────────┘  └────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

## 📁 Project Structure

```
wowmap/
├── src/
│   ├── app/
│   │   ├── components/
│   │   │   ├── header/              # App header with stats
│   │   │   ├── toolbar/             # Main toolbar (views, filters, live tracking)
│   │   │   ├── map/                 # Leaflet map with minimap tiles
│   │   │   │   ├── map.component.ts/html/css
│   │   │   │   ├── minimap-layer.service.ts    # Custom Leaflet GridLayer
│   │   │   │   ├── debug-grid.component.ts     # ADT tile grid overlay
│   │   │   │   └── coord-transform.ts          # WoW ↔ Leaflet coordinate transforms
│   │   │   ├── inspector/           # Zone detail sidebar
│   │   │   ├── pvp-events/          # PvP kill/death tracking panel
│   │   │   │   ├── pvp-events-panel.component.ts/html/css
│   │   │   └── pvp-events/          # PvP events panel (filter, list, modal)
│   │   ├── services/
│   │   │   ├── pvp-event.service.ts         # Event management & live tracking
│   │   │   ├── electron.service.ts          # Electron IPC wrapper
│   │   │   └── live-tracking.service.ts     # Live tracking orchestration
│   │   ├── models/
│   │   │   ├── zone.model.ts                # Zone, faction, view types
│   │   │   ├── pvp-event.model.ts           # PvP event, filters, stats
│   │   │   └── live-tracking.config.ts      # Live tracking configuration
│   │   ├── utils/
│   │   │   ├── zone.utils.ts                # Zone color/faction utilities
│   │   │   └── coord-transform.ts           # Coordinate transformations
│   │   ├── data/
│   │   │   └── zones.data.ts                # Static zone definitions (59 zones)
│   │   ├── config/
│   │   │   └── live-tracking.config.ts      # Live tracking defaults
│   │   ├── app.component.ts/html/css        # Root component
│   │   ├── app.config.ts                    # Angular config
│   │   ├── main.ts                          # Bootstrap
│   │   ├── styles.css                       # Global styles + Leaflet + Tailwind
│   │   └── index.html
│   ├── textures/                            # WoW minimap tiles (gitignored)
│   │   ├── azeroth/          # Eastern Kingdoms tiles (mapXX_YY.png)
│   │   ├── kalimdor/         # Kalimdor tiles
│   │   └── kalimdor2/        # Additional Kalimdor tiles
│   ├── icons/
│   │   └── classes/          # Class icons (warrior.png, mage.png, etc.)
│   └── index.html
├── electron/
│   ├── main.ts                 # Electron main process
│   └── preload.ts              # Context bridge (IPC exposure)
├── lua/                          # WoW Addon (copy to Interface/AddOns/)
│   └── BlackWorldPvPAtlas/       # Addon folder
│       ├── BlackWorldPvPAtlas.toc   # Addon manifest (Interface: 11500 for Classic Era)
│       └── BlackWorldPvPAtlas.lua   # Combined loader with both Pixel & Chat Log bridges
├── angular.json                  # Angular CLI config
├── package.json                  # Dependencies & scripts
├── tsconfig.json                 # TypeScript config
├── esbuild.electron.config.js    # Electron main process bundler
└── tailwind.config.js            # Tailwind CSS config
```

## 🧩 Component Responsibilities

### **Map View** (`src/app/components/map/`)

| File | Responsibility |
|------|----------------|
| `map.component.ts` | Main map container, Leaflet initialization, zone polygon rendering, camera controls (pan/zoom), view switching (All/Kalimdor/EK) |
| `map.component.html` | Map container, zoom controls, legend, hover tooltip, debug grid toggle |
| `map.component.css` | Leaflet customizations, zone polygon styles, hover/selected states, debug grid |
| `minimap-layer.service.ts` | **Custom Leaflet GridLayer** - loads `textures/{continent}/map{XX}_{YY}.png`, handles missing tiles, overview layers for zoom < 5 |
| `debug-grid.component.ts` | Toggleable ADT tile grid overlay with coordinate labels for calibration |
| `coord-transform.ts` | Coordinate transforms: WoW ADT (0-63) ↔ Leaflet CRS.Simple ↔ Legacy SVG |

### **Toolbar** (`src/app/components/toolbar/`)

| Element | Responsibility |
|---------|----------------|
| View Switcher | All Azeroth / Kalimdor / Eastern Kingdoms |
| Search | Zone/hub search with clear |
| Faction Filters | Alliance / Horde / Contested toggles |
| Level Bracket | 1-20, 20-35, 35-50, 50-60, All |
| Hotspots Toggle | Show only hotspot zones |
| Terrain Opacity | Slider (0-1) for minimap visibility |
| PvP Events Toggle | Opens/closes PvP Events panel |

### **Inspector Panel** (`src/app/components/inspector/`)

- Zone detail view with tactical summary
- Faction control simulation (Alliance/Horde/Contested)
- Town/hub lists (Alliance/Horde/Neutral)
- World PvP flashpoints with danger levels

### **PvP Events Panel** (`src/app/components/pvp-events/`)

| Component | Responsibility |
|-----------|----------------|
| `pvp-events-panel.component.ts` | Filter state, event list, detail modal, export/import, simulation |
| `pvp-events-panel.component.html` | Filter panel, event list grid, detail modal |
| `pvp-events-panel.component.css` | Panel layout, event rows, modal, filter grid, class icons |
| `pvp-event.service.ts` | Event CRUD, filtering, stats computation, Electron IPC, simulation |
| `pvp-event.model.ts` | TypeScript interfaces for events, filters, stats |

### **Live Tracking** (`src/app/services/live-tracking.service.ts`)

- Orchestrates Pixel Bridge & Chat Log Bridge
- Auto-fallback from Pixel → Chat Log
- WoW window detection & path resolution
- Position update broadcasting via Electron IPC

### **Electron Main Process** (`electron/main.ts`)

| Handler | Purpose |
|---------|---------|
| `live-tracking:pixel:start` | Captures the WoW window and decodes the addon's 24×4 region (six 4×4 tiles) |
| `live-tracking:pixel:capture` | Single capture trigger |
| `live-tracking:chatlog:start` | Tails `Logs/WoWChatLog.txt` with regex parsing |
| `live-tracking:find-window` | Finds WoW window via `desktopCapturer` |
| `live-tracking:find-wow-path` | Searches common WoW install locations |
| `store:*` | Persistent key-value storage |

### **WoW Addon** (`lua/BlackWorldPvPAtlas/`)

| File | Method | Frequency | Data |
|------|--------|-----------|------|
| `BlackWorldPvPAtlas.lua` | Pixel Bridge with map position and combat-log PvP counters | 4 FPS | mapID, X, Y, PvP kill/death counters |
| `BlackWorldPvPAtlas.toc` | Manifest (Interface: 11500, Classic Era compatible) | N/A | Addon metadata |

**Bridges (internal to single addon):**
- **Pixel Bridge**: 24×4 pixel region at (0,0) (six 4×4 tiles) encoding mapID, normalized X/Y, player dead state, and 16-bit PvP kill/death counters - 4 FPS
- **Chat Log Bridge**: Writes to `Logs/WoWChatLog.txt` via `print()` when `/chatlog` enabled - 1 FPS

## 🗺️ Map & Coordinate System

### **WoW ADT Tile Grid**
- 64×64 tile grid (0-63, 0-63)
- Each tile = 512×512 PNG (256×256 for kalimdor2)
- **Azeroth (Eastern Kingdoms)**: X 17-58, Y 7-61
- **Kalimdor**: X 0-56, Y 0-55

### **Leaflet CRS.Simple**
- `lat = -tileY`, `lng = tileX`
- Bounds: `[[-64, 0], [0, 64]]`
- Native zoom ≈ 5 (1 tile = 1 Leaflet tile at zoom 5)

### **Coordinate Transforms** (`coord-transform.ts`)
```typescript
// ADT tile → Leaflet LatLng
tileToLatLng(tileX, tileY) => { lat: -tileY, lng: tileX }

// SVG (legacy) → ADT tile
svgToTileCoord(svgX, svgY) => { x: svgX/1000*64, y: svgY/780*64 }

// Zone centroid → Leaflet
getZoneLatLng(zone) => tileToLatLng(svgToTileCoord(zone.cx, zone.cy))
```

## 🎮 Live Tracking Setup

### **Pixel Bridge** (Recommended - Real-time)
1. Install WoW addon: Copy `lua/BlackWorldPvPAtlas/` → `Interface/AddOns/BlackWorldPvPAtlas/`
2. Enable **Azeroth World PvP Atlas** in WoW AddOns menu at character select
3. Enter game, run `/atlas pixel on` in-game
4. Click **PvP Events** → **Pixel Bridge** in app. PvP events are recognized from the addon combat log; participant names are not encoded by the pixel bridge.

### **Chat Log Bridge** (Fallback)
1. Enable chat logging in WoW: `/chatlog`
2. Run `/atlas chatlog on` in-game
3. Click **PvP Events** → **Chat Log Bridge** in app

### **Commands**
| Command | Action |
|---------|--------|
| `/atlas pixel on/off` | Toggle Pixel Bridge |
| `/atlas chatlog on/off` | Toggle Chat Log Bridge |
| `/atlas test` | Manual position update |

## 🛠️ Development

### **Commands**
```bash
# Development (Angular + Electron hot reload)
npm run electron:dev

# Production build
npm run electron:build

# Run production
npm run electron

# Package installers
npm run electron:dist
```

### **Key Dependencies**
- **Angular 19** (standalone components, signals)
- **Leaflet 1.9+** (CRS.Simple map)
- **Electron 32** (desktop shell)
- **esbuild** (Electron main process bundling)
- **Tailwind CSS** (utility-first styling)
- **electron-builder** (installer creation)

### **Texture Requirements**
Place WoW minimap tiles in `src/textures/`:
```
src/textures/
├── azeroth/
│   ├── map17_37.png ... map58_61.png
├── kalimdor/
│   ├── map00_00.png ... map56_55.png
└── kalimdor2/
    └── map25_09.png ... map36_26.png
```

### **Class Icons**
Place in `src/icons/classes/`: `warrior.png`, `mage.png`, `rogue.png`, etc.

## 📊 PvP Event Model

```typescript
interface PvPEvent {
  id: string;
  type: 'kill' | 'death';
  timestamp: number;
  zoneId: string;
  zoneName: string;
  continent: 'Kalimdor' | 'Eastern Kingdoms';
  victim: { name, class, level, faction, realm?, guild? };
  opponent: { name, class, level, faction, realm?, guild? };
  honorGained?: number;
  isHonorableKill?: boolean;
  isDishonorableKill?: boolean;
  source: 'pixel' | 'chatlog' | 'manual' | 'simulation';
}
```

## 📦 Build & Distribution

```bash
# Development build
npm run electron:build

# Production installer
npm run electron:dist
# Output: dist/electron-build/
# - NSIS (Windows)
# - DMG (macOS)
# - AppImage (Linux)
```

## 🔧 Configuration

### **Live Tracking Config** (`src/app/config/live-tracking.config.ts`)
```typescript
{
  preferredMethod: 'auto' | 'pixel' | 'chatlog',
  fallbackToChatLog: true,
  pixelBridge: { captureIntervalMs: 200, colorTolerance: 2 },
  chatLogBridge: { pollIntervalMs: 1000, logPrefix: '[AZEROTH_ATLAS]' },
  windowDetection: { titlePatterns: ['World of Warcraft', 'WoW'] }
}
```

## 🐛 Debugging

- **Debug Grid**: Toggle in map component (`debugMode` input)
- **Simulate Events**: Toolbar button (🎲) generates 50 random events
- **Electron DevTools**: Opens automatically in development mode
- **Console Logs**: Pixel/ChatLog bridge status in DevTools console

## 📝 License

MIT License - See LICENSE file for details.

---

*Built with ❤️ for the WoW PvP community*
