import { AzerothZone } from '../../../models/zone.model';

export const mulgore: AzerothZone = {
  id: 'mulgore',
  name: 'Mulgore & Thunder Bluff',
  continent: 'Kalimdor',
  faction: 'horde',
  defaultFaction: 'horde',
  minLevel: 1,
  maxLevel: 10,
  cx: 34,
  cy: 36,
  radius: 3,
  polygon: '31,34 36,34 36,39 31,39',
  tileBounds: { topLeft: { x: 31, y: 34 }, bottomRight: { x: 35, y: 38 } },
  isCapital: true,
  allianceHubs: [],
  hordeHubs: ['Thunder Bluff (Capital)', 'Bloodhoof Village'],
  neutralHubs: [],
  hotspots: [
    { name: 'Thunder Bluff Elevators', description: 'Deadly knockback/mind-control hazard during capital raids.', dangerLevel: 'High' }
  ],
  tacticalSummary: 'Serene Tauren mesas. Deep inside Horde territory with natural cliff defenses.'
};