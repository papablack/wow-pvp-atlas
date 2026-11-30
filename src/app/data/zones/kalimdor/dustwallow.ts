import { AzerothZone } from '../../../models/zone.model';

export const dustwallow: AzerothZone = {
  id: 'dustwallow',
  name: 'Dustwallow Marsh',
  continent: 'Kalimdor',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 35,
  maxLevel: 45,
  cx: 44,
  cy: 34,
  radius: 4,
  polygon: '41,30 46,30 46,38 41,38',
  tileBounds: { topLeft: { x: 41, y: 30 }, bottomRight: { x: 45, y: 37 } },
  isHotspotZone: true,
  allianceHubs: ['Theramore Isle'],
  hordeHubs: ['Brackenwall Village'],
  neutralHubs: ['Mudsprocket'],
  hotspots: [
    { name: "Onyxia's Lair Entrance", description: 'Major 40-man raid entrance; fierce PvP on raid nights over World Buffs.', dangerLevel: 'Extreme' }
  ],
  tacticalSummary: "Murky swamp housing Jaina Proudmoore's fortress of Theramore and the entrance to Onyxia's Lair."
};