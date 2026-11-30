import { AzerothZone } from '../../../models/zone.model';

export const moonglade: AzerothZone = {
  id: 'moonglade',
  name: 'Moonglade',
  continent: 'Kalimdor',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 1,
  maxLevel: 60,
  cx: 39,
  cy: 16,
  radius: 2,
  polygon: '37,15 41,15 41,17 37,17',
  tileBounds: { topLeft: { x: 37, y: 15 }, bottomRight: { x: 40, y: 16 } },
  allianceHubs: ["Lake Elune'ara (Druid)"],
  hordeHubs: ['Nighthaven (Neutral/Druid)'],
  neutralHubs: ['Nighthaven'],
  hotspots: [
    { name: 'Barrow Dens & Timbermaw Exit', description: 'High-traffic sanctuary where Omen spawns during Lunar Festival.', dangerLevel: 'High' }
  ],
  tacticalSummary: 'Sacred Druidic sanctuary. Guards heavily punish combat inside Nighthaven, though skirmishes occur near the Timbermaw Hold tunnel.'
};