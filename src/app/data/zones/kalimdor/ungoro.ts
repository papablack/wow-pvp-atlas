import { AzerothZone } from '../../../models/zone.model';

export const ungoro: AzerothZone = {
  id: 'ungoro',
  name: "Un'Goro Crater",
  continent: 'Kalimdor',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 48,
  maxLevel: 55,
  cx: 38,
  cy: 48,
  radius: 3,
  polygon: '35,45 41,45 41,50 35,50',
  tileBounds: { topLeft: { x: 35, y: 45 }, bottomRight: { x: 40, y: 49 } },
  allianceHubs: [],
  hordeHubs: [],
  neutralHubs: ["Marshal's Refuge"],
  hotspots: [
    { name: 'Devilsaur Hunting Grounds', description: 'Fierce guild competition over Devilsaur Leather spawns.', dangerLevel: 'Extreme' }
  ],
  tacticalSummary: 'Prehistoric jungle basin with no faction guards. Devilsaur mafia conflicts make it a premier PvP hunting ground.'
};