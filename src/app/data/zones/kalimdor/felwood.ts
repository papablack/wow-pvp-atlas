import { AzerothZone } from '../../../models/zone.model';

export const felwood: AzerothZone = {
  id: 'felwood',
  name: 'Felwood',
  continent: 'Kalimdor',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 48,
  maxLevel: 55,
  cx: 34,
  cy: 20,
  radius: 4,
  polygon: '32,17 36,17 36,24 32,24',
  tileBounds: { topLeft: { x: 32, y: 17 }, bottomRight: { x: 35, y: 23 } },
  isHotspotZone: true,
  allianceHubs: ['Talonbranch Glade'],
  hordeHubs: ['Bloodvenom Post'],
  neutralHubs: ['Emerald Sanctuary'],
  hotspots: [
    { name: 'Songflower Serenade Blooms', description: 'World Buff hunters clash fiercely every 25 minutes over cleansed Songflowers.', dangerLevel: 'Legendary' },
    { name: 'Timbermaw Hold Entrance', description: 'Narrow cave entrance choke point.', dangerLevel: 'High' }
  ],
  tacticalSummary: 'Corrupted forest and prime World Buff battleground. Raid-geared players patrol Songflower spawns to purge enemy buffs.'
};