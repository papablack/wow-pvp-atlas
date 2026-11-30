import { AzerothZone } from '../../../models/zone.model';

export const alterac: AzerothZone = {
  id: 'alterac',
  name: 'Alterac Mountains',
  continent: 'Eastern Kingdoms',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 30,
  maxLevel: 40,
  cx: 44,
  cy: 20,
  radius: 2,
  polygon: '42,18 46,18 46,22 42,22',
  tileBounds: { topLeft: { x: 42, y: 18 }, bottomRight: { x: 45, y: 21 } },
  allianceHubs: ['Alterac Valley Portal (Alliance)'],
  hordeHubs: ['Alterac Valley Portal (Horde)'],
  neutralHubs: [],
  hotspots: [
    { name: 'Alterac Valley Cavern Entrances', description: 'Players queuing or fighting outside the AV battleground portals.', dangerLevel: 'High' }
  ],
  tacticalSummary: 'Snow-capped ruins housing the battleground portals for Alterac Valley.'
};