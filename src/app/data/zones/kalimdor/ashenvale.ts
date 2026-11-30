import { AzerothZone } from '../../../models/zone.model';

export const ashenvale: AzerothZone = {
  id: 'ashenvale',
  name: 'Ashenvale',
  continent: 'Kalimdor',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 18,
  maxLevel: 30,
  cx: 32,
  cy: 27,
  radius: 4,
  polygon: '28,24 35,24 35,30 28,30',
  tileBounds: { topLeft: { x: 28, y: 24 }, bottomRight: { x: 34, y: 29 } },
  isHotspotZone: true,
  allianceHubs: ['Astranaar', "Maestra's Post", 'Forest Song'],
  hordeHubs: ['Splintertree Post', "Zoram'gar Outpost"],
  neutralHubs: [],
  hotspots: [
    { name: 'Astranaar', description: 'First major contested town Alliance leveling players encounter; frequent Horde raids.', dangerLevel: 'Extreme' },
    { name: 'Warsong Lumber Camp', description: 'Frontline clash between Night Elf Sentinels and Warsong Outriders.', dangerLevel: 'High' }
  ],
  tacticalSummary: 'The ancient border warzone between Night Elves and the Horde. Expect constant open-world skirmishes along the main road.'
};