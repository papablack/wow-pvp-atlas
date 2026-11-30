import { AzerothZone } from '../../../models/zone.model';

export const westernplaguelands: AzerothZone = {
  id: 'westernplaguelands',
  name: 'Western Plaguelands',
  continent: 'Eastern Kingdoms',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 51,
  maxLevel: 58,
  cx: 46,
  cy: 17,
  radius: 3,
  polygon: '43,15 48,15 48,19 43,19',
  tileBounds: { topLeft: { x: 43, y: 15 }, bottomRight: { x: 47, y: 18 } },
  isHotspotZone: true,
  allianceHubs: ['Chillwind Camp'],
  hordeHubs: ['The Bulwark'],
  neutralHubs: ['Caer Darrow (Scholomance)'],
  hotspots: [
    { name: 'Scholomance & Chillwind Camp', description: 'High-level dungeon runners and Argent Dawn grinders clash constantly.', dangerLevel: 'Extreme' }
  ],
  tacticalSummary: 'Blighted farmland separating Tirisfal from the Eastern Plaguelands. Heavy endgame traffic.'
};