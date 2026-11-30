import { AzerothZone } from '../../../models/zone.model';

export const tanaris: AzerothZone = {
  id: 'tanaris',
  name: 'Tanaris',
  continent: 'Kalimdor',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 40,
  maxLevel: 50,
  cx: 44,
  cy: 47,
  radius: 4,
  polygon: '40,43 47,43 47,51 40,51',
  tileBounds: { topLeft: { x: 40, y: 43 }, bottomRight: { x: 46, y: 50 } },
  isHotspotZone: true,
  allianceHubs: [],
  hordeHubs: [],
  neutralHubs: ['Gadgetzan (Goblin)', 'Steamwheedle Port'],
  hotspots: [
    { name: 'Gadgetzan', description: 'Notorious Goblin desert hub where guard range exploits and PvP chaos thrive.', dangerLevel: 'Extreme' },
    { name: "Zul'Farrak Entrance", description: 'Level 44-50 dungeon bottleneck.', dangerLevel: 'High' }
  ],
  tacticalSummary: 'Sun-scorched desert anchored by Gadgetzan. One of the most active mid-to-late game World PvP hubs in Azeroth.'
};