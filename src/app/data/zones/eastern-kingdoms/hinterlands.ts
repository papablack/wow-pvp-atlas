import { AzerothZone } from '../../../models/zone.model';

export const hinterlands: AzerothZone = {
  id: 'hinterlands',
  name: 'The Hinterlands',
  continent: 'Eastern Kingdoms',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 40,
  maxLevel: 50,
  cx: 54,
  cy: 22,
  radius: 3,
  polygon: '52,20 57,20 57,23 52,23',
  tileBounds: { topLeft: { x: 52, y: 20 }, bottomRight: { x: 56, y: 22 } },
  allianceHubs: ['Aerie Peak'],
  hordeHubs: ['Revantusk Village'],
  neutralHubs: [],
  hotspots: [
    { name: 'Seradane (Emerald Dragon)', description: 'World Boss Emeriss/Lethon/Ysondre/Taerar spawn site.', dangerLevel: 'Extreme' }
  ],
  tacticalSummary: 'Wildhammer Dwarf and Revantusk Troll territory. Quiet until a Nightmare Dragon spawns at Seradane.'
};