import { AzerothZone } from '../../../models/zone.model';

export const winterspring: AzerothZone = {
  id: 'winterspring',
  name: 'Winterspring',
  continent: 'Kalimdor',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 53,
  maxLevel: 60,
  cx: 39,
  cy: 20,
  radius: 3,
  polygon: '36,18 42,18 42,23 36,23',
  tileBounds: { topLeft: { x: 36, y: 18 }, bottomRight: { x: 41, y: 22 } },
  isHotspotZone: true,
  allianceHubs: ['Starfall Village'],
  hordeHubs: ['Everlook (Goblin)'],
  neutralHubs: ['Everlook'],
  hotspots: [
    { name: 'Everlook', description: 'Neutral Goblin town where roof-camping snipers and close-quarters brawls erupt constantly.', dangerLevel: 'Extreme' },
    { name: 'Frostwhisper Gorge', description: 'Rich Thorium & Black Lotus farming route contested by max-level guilds.', dangerLevel: 'Extreme' }
  ],
  tacticalSummary: 'Endgame frozen wasteland. High-stakes World PvP over Black Lotus, Rich Thorium veins, and Timbermaw reputation.'
};