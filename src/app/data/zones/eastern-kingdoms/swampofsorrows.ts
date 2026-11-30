import { AzerothZone } from '../../../models/zone.model';

export const swampofsorrows: AzerothZone = {
  id: 'swampofsorrows',
  name: 'Swamp of Sorrows',
  continent: 'Eastern Kingdoms',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 35,
  maxLevel: 45,
  cx: 40,
  cy: 51,
  radius: 3,
  polygon: '36,49 42,49 42,57 36,57',
  tileBounds: { topLeft: { x: 36, y: 49 }, bottomRight: { x: 41, y: 56 } },
  allianceHubs: [],
  hordeHubs: ['Stonard'],
  neutralHubs: [],
  hotspots: [
    { name: 'Sunken Temple Entrance', description: 'Dungeon group skirmishes in the central lake.', dangerLevel: 'High' }
  ],
  tacticalSummary: 'Misty marsh housing the Horde fortress of Stonard and the Sunken Temple.'
};