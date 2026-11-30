import { AzerothZone } from '../../../models/zone.model';

export const silithus: AzerothZone = {
  id: 'silithus',
  name: 'Silithus',
  continent: 'Kalimdor',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 55,
  maxLevel: 60,
  cx: 30,
  cy: 50,
  radius: 3,
  polygon: '28,49 33,49 33,52 28,52',
  tileBounds: { topLeft: { x: 28, y: 49 }, bottomRight: { x: 32, y: 51 } },
  isHotspotZone: true,
  allianceHubs: ['Cenarion Hold (Neutral)'],
  hordeHubs: ['Cenarion Hold (Neutral)'],
  neutralHubs: ['Cenarion Hold'],
  hotspots: [
    { name: "Gates of Ahn'Qiraj & Hive'Regal", description: 'Endgame warzone for Scarab Lord farming, Twilight texts, and AQ40 raid clashes.', dangerLevel: 'Legendary' }
  ],
  tacticalSummary: 'The ultimate endgame desert warzone. Massive 40v40 battles rage around Cenarion Hold and the Gates of Ahn\'Qiraj.'
};