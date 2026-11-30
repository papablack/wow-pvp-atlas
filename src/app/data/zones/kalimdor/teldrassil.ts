import { AzerothZone } from '../../../models/zone.model';

export const teldrassil: AzerothZone = {
  id: 'teldrassil',
  name: 'Teldrassil & Darnassus',
  continent: 'Kalimdor',
  faction: 'alliance',
  defaultFaction: 'alliance',
  minLevel: 1,
  maxLevel: 10,
  cx: 29,
  cy: 12,
  radius: 4,
  polygon: '25,10 33,10 33,15 25,15',
  tileBounds: { topLeft: { x: 25, y: 10 }, bottomRight: { x: 32, y: 14 } },
  isCapital: true,
  allianceHubs: ['Darnassus (Capital)', 'Dolanaar', "Rut'theran Village"],
  hordeHubs: [],
  neutralHubs: [],
  hotspots: [
    { name: "Rut'theran Dock", description: 'Chokepoint boat dock to Darkshore; rare Horde raid target.', dangerLevel: 'High' }
  ],
  tacticalSummary: 'Night Elf homeland perched atop the World Tree. Deep inside Alliance territory; Horde raiders must swim or sneak onto the boat from Auberdine.'
};