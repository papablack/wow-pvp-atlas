import { AzerothZone } from '../../../models/zone.model';

export const hillsbrad: AzerothZone = {
  id: 'hillsbrad',
  name: 'Hillsbrad Foothills',
  continent: 'Eastern Kingdoms',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 20,
  maxLevel: 30,
  cx: 39,
  cy: 22,
  radius: 3,
  polygon: '36,20 42,20 42,25 36,25',
  tileBounds: { topLeft: { x: 36, y: 20 }, bottomRight: { x: 41, y: 24 } },
  isHotspotZone: true,
  allianceHubs: ['Southshore'],
  hordeHubs: ['Tarren Mill'],
  neutralHubs: [],
  hotspots: [
    { name: 'Tarren Mill vs. Southshore', description: 'The most legendary World PvP battleground in WoW history. Endless tug-of-war raids.', dangerLevel: 'Legendary' }
  ],
  tacticalSummary: 'Birthplace of World PvP. The open fields between Tarren Mill and Southshore host iconic 100-player faction wars.'
};