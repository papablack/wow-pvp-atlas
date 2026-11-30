import { AzerothZone } from '../../../models/zone.model';

export const feralas: AzerothZone = {
  id: 'feralas',
  name: 'Feralas',
  continent: 'Kalimdor',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 40,
  maxLevel: 50,
  cx: 30,
  cy: 40,
  radius: 5,
  polygon: '26,36 34,36 34,45 26,45',
  tileBounds: { topLeft: { x: 26, y: 36 }, bottomRight: { x: 33, y: 44 } },
  isHotspotZone: true,
  allianceHubs: ['Feathermoon Stronghold'],
  hordeHubs: ['Camp Mojache'],
  neutralHubs: [],
  hotspots: [
    { name: 'Dire Maul Arena & Entrance', description: 'High-traffic endgame dungeon hub and tribute buff farming zone.', dangerLevel: 'Extreme' }
  ],
  tacticalSummary: 'Lush ancient rainforest. Dire Maul makes Feralas a constant crossroads for level 60 raiders.'
};