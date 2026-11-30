import { AzerothZone } from '../../../models/zone.model';

export const barrens: AzerothZone = {
  id: 'barrens',
  name: 'The Barrens',
  continent: 'Kalimdor',
  faction: 'horde',
  defaultFaction: 'horde',
  minLevel: 10,
  maxLevel: 25,
  cx: 38,
  cy: 34,
  radius: 4,
  polygon: '34,30 41,30 41,38 34,38',
  tileBounds: { topLeft: { x: 34, y: 30 }, bottomRight: { x: 40, y: 37 } },
  isHotspotZone: true,
  allianceHubs: [],
  hordeHubs: ['The Crossroads', 'Camp Taurajo'],
  neutralHubs: ['Ratchet'],
  hotspots: [
    { name: 'The Crossroads', description: 'Iconic Horde hub; frequent site of massive low-level and max-level PvP brawls.', dangerLevel: 'Extreme' },
    { name: 'Ratchet', description: 'Neutral Goblin port connecting Kalimdor to Booty Bay.', dangerLevel: 'High' }
  ],
  tacticalSummary: 'Heartland of the Kalimdor Horde. Alliance players traveling to Razorfen dungeons or Ratchet must stay alert.'
};