import type { LiveTrackingConfig, LiveTrackingMethod, LivePosition, LiveTrackingStatus } from '../../types/live-tracking.types';

export type { LiveTrackingConfig, LiveTrackingMethod, LivePosition, LiveTrackingStatus } from '../../types/live-tracking.types';

export const DEFAULT_LIVE_TRACKING_CONFIG: LiveTrackingConfig = {
  enabled: true,
  preferredMethod: 'auto',
  fallbackToChatLog: true,
  
  pixelBridge: {
    captureRegion: { x: 0, y: 0, width: 4, height: 1 },
    pixelLayout: {
      count: 4,
      encoding: 'uint16_red_only',
      mapIdPixels: [0, 1],
      hashPixels: [2, 3]
    },
    captureIntervalMs: 200,
    colorTolerance: 2,
    confidenceThreshold: 0.95
  },
  
  chatLogBridge: {
    logPath: 'Logs/WoWChatLog.txt',
    logPrefix: '[AZEROTH_ATLAS]',
    parseRegex: '\\[AZEROTH_ATLAS\\] mapID=(\\d+) x=(\\d+) y=(\\d+) zone="([^"]*)" subZone="([^"]*)" player="([^"]*)" realm="([^"]*)" faction="([^"]*)" level=(\\d+) class="([^"]*)" timestamp=(\\d+)',
    pollIntervalMs: 1000,
    maxLinesPerPoll: 100,
    encoding: 'utf8'
  },
  
  updateIntervalMs: 200,
  maxPositionAgeMs: 5000,
  
  windowDetection: {
    titlePatterns: ['World of Warcraft', 'WoW', 'WOW'],
    processPatterns: ['Wow.exe', 'Wow-64.exe', 'World of Warcraft.exe'],
    classPatterns: ['GxWindowClass', 'GxWindowClassD3D']
  },

  wowGameDirectory: ''
};
