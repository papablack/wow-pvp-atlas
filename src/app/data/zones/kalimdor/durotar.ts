import { AzerothZone } from '../../../models/zone.model';

export const durotar: AzerothZone = {
  id: 'durotar',
  name: 'Durotar & Orgrimmar',
  continent: 'Kalimdor',
  faction: 'horde',
  defaultFaction: 'horde',
  minLevel: 1,
  maxLevel: 10,
  cx: 44,
  cy: 26,
  radius: 3,
  polygon: '41,24 46,24 46,29 41,29',
  tileBounds: { topLeft: { x: 41, y: 24 }, bottomRight: { x: 45, y: 28 } },
  isCapital: true,
  allianceHubs: [],
  hordeHubs: ['Orgrimmar (Capital)', 'Razor Hill', "Sen'jin Village"],
  neutralHubs: [],
  hotspots: [
    { name: 'Orgrimmar Front Gates', description: 'Famous dueling grounds and destination for Alliance city raids.', dangerLevel: 'Extreme' }
  ],
  tacticalSummary: 'Fortified Orcish homeland. Safely Horde-controlled, though Alliance stealth squads occasionally infiltrate the Valley of Wisdom.'
};