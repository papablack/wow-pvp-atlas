import { AzerothZone } from '../../../models/zone.model';

export const desolace: AzerothZone = {
  id: 'desolace',
  name: 'Desolace',
  continent: 'Kalimdor',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 30,
  maxLevel: 40,
  cx: 28,
  cy: 36,
  radius: 3,
  polygon: '26,33 31,33 31,39 26,39',
  tileBounds: { topLeft: { x: 26, y: 33 }, bottomRight: { x: 30, y: 38 } },
  allianceHubs: ["Nijel's Point"],
  hordeHubs: ['Shadowprey Village'],
  neutralHubs: ['Ethel Rethor'],
  hotspots: [
    { name: 'Maraudon Entrance', description: 'Subterranean cavern skirmishes between dungeon groups.', dangerLevel: 'High' }
  ],
  tacticalSummary: 'Bleak centaur-dominated badlands. Scattered quest hubs lead to sudden 1v1 encounters.'
};