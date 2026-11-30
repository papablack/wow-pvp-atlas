import { AzerothZone } from '../../../models/zone.model';

export const wetlands: AzerothZone = {
  id: 'wetlands',
  name: 'Wetlands',
  continent: 'Eastern Kingdoms',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 20,
  maxLevel: 30,
  cx: 52,
  cy: 25,
  radius: 3,
  polygon: '50,23 55,23 55,27 50,27',
  tileBounds: { topLeft: { x: 50, y: 23 }, bottomRight: { x: 54, y: 26 } },
  allianceHubs: ['Menethil Harbor'],
  hordeHubs: [],
  neutralHubs: [],
  hotspots: [
    { name: 'Menethil Harbor Docks', description: 'Critical Alliance boat hub to Theramore and Auberdine; prime Horde ambush spot.', dangerLevel: 'Extreme' }
  ],
  tacticalSummary: 'Despite being contested, Menethil Harbor is an Alliance naval lifeline frequently targeted by Horde rogues and raid groups.'
};