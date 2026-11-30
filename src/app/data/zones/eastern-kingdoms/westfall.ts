import { AzerothZone } from '../../../models/zone.model';

export const westfall: AzerothZone = {
  id: 'westfall',
  name: 'Westfall',
  continent: 'Eastern Kingdoms',
  faction: 'alliance',
  defaultFaction: 'alliance',
  minLevel: 10,
  maxLevel: 20,
  cx: 30,
  cy: 50,
  radius: 3,
  polygon: '27,47 32,47 32,52 27,52',
  tileBounds: { topLeft: { x: 27, y: 47 }, bottomRight: { x: 31, y: 51 } },
  allianceHubs: ['Sentinel Hill'],
  hordeHubs: [],
  neutralHubs: [],
  hotspots: [
    { name: 'Moonbrook (Deadmines)', description: 'Safe Alliance zone, though Horde groups occasionally run Deadmines.', dangerLevel: 'High' }
  ],
  tacticalSummary: 'Golden farmlands patrolled by the People\'s Militia. Safe territory for Alliance adventurers.'
};