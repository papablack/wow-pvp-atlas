import { AzerothZone } from '../../../models/zone.model';

export const stonetalon: AzerothZone = {
  id: 'stonetalon',
  name: 'Stonetalon Mountains',
  continent: 'Kalimdor',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 15,
  maxLevel: 27,
  cx: 31,
  cy: 32,
  radius: 3,
  polygon: '28,30 34,30 34,35 28,35',
  tileBounds: { topLeft: { x: 28, y: 30 }, bottomRight: { x: 33, y: 34 } },
  allianceHubs: ['Stonetalon Peak'],
  hordeHubs: ['Sun Rock Retreat'],
  neutralHubs: [],
  hotspots: [
    { name: 'Charred Vale & Windshear Crag', description: 'Narrow mountain passes funneling both factions into close encounters.', dangerLevel: 'High' }
  ],
  tacticalSummary: 'Rugged canyons and goblin logging operations. High verticality makes ambushes from ridges common.'
};