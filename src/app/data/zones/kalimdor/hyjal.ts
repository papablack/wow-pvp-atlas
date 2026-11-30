import { AzerothZone } from '../../../models/zone.model';

export const hyjal: AzerothZone = {
  id: 'hyjal',
  name: 'Mount Hyjal',
  continent: 'Kalimdor',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 60,
  maxLevel: 60,
  cx: 37,
  cy: 23,
  radius: 3,
  polygon: '34,20 40,20 40,26 34,26',
  tileBounds: { topLeft: { x: 34, y: 20 }, bottomRight: { x: 39, y: 25 } },
  isHotspotZone: true,
  allianceHubs: [],
  hordeHubs: [],
  neutralHubs: [],
  hotspots: [
    { name: 'Hyjal Summit', description: 'Entrance to the 20-player Hyjal Summit raid, where guilds stage and rival groups clash.', dangerLevel: 'Legendary' },
    { name: 'Darkwhisper Gorge', description: 'Narrow pass south of Winterspring that every player must cross to reach Hyjal.', dangerLevel: 'Extreme' }
  ],
  tacticalSummary: 'Level 60 endgame zone reached through Darkwhisper Gorge south of Winterspring. Organized guilds contest the summit and its approaches.'
};