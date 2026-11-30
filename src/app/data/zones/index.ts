import { AzerothZone } from '../../models/zone.model';

// Kalimdor zones
import { teldrassil } from './kalimdor/teldrassil';
import { darkshore } from './kalimdor/darkshore';
import { moonglade } from './kalimdor/moonglade';
import { winterspring } from './kalimdor/winterspring';
import { felwood } from './kalimdor/felwood';
import { ashenvale } from './kalimdor/ashenvale';
import { azshara } from './kalimdor/azshara';
import { stonetalon } from './kalimdor/stonetalon';
import { barrens } from './kalimdor/barrens';
import { durotar } from './kalimdor/durotar';
import { mulgore } from './kalimdor/mulgore';
import { desolace } from './kalimdor/desolace';
import { dustwallow } from './kalimdor/dustwallow';
import { feralas } from './kalimdor/feralas';
import { thousandneedles } from './kalimdor/thousandneedles';
import { tanaris } from './kalimdor/tanaris';
import { ungoro } from './kalimdor/ungoro';
import { silithus } from './kalimdor/silithus';

// Eastern Kingdoms zones
import { tirisfal } from './eastern-kingdoms/tirisfal';
import { westernplaguelands } from './eastern-kingdoms/westernplaguelands';
import { easternplaguelands } from './eastern-kingdoms/easternplaguelands';
import { silverpine } from './eastern-kingdoms/silverpine';
import { hillsbrad } from './eastern-kingdoms/hillsbrad';
import { alterac } from './eastern-kingdoms/alterac';
import { hinterlands } from './eastern-kingdoms/hinterlands';
import { arathi } from './eastern-kingdoms/arathi';
import { wetlands } from './eastern-kingdoms/wetlands';
import { dunmorogh } from './eastern-kingdoms/dunmorogh';
import { lochmodan } from './eastern-kingdoms/lochmodan';
import { searinggorge } from './eastern-kingdoms/searinggorge';
import { badlands } from './eastern-kingdoms/badlands';
import { burningsteppes } from './eastern-kingdoms/burningsteppes';
import { elwynn } from './eastern-kingdoms/elwynn';
import { redridge } from './eastern-kingdoms/redridge';
import { westfall } from './eastern-kingdoms/westfall';
import { duskwood } from './eastern-kingdoms/duskwood';
import { swampofsorrows } from './eastern-kingdoms/swampofsorrows';
import { blastedlands } from './eastern-kingdoms/blastedlands';
import { stranglethorn } from './eastern-kingdoms/stranglethorn';
import { hyjal } from './kalimdor/hyjal';
import { deadwindpass } from './eastern-kingdoms/deadwind';
import { riverglades } from './eastern-kingdoms/riverglades';

export const INITIAL_ZONES: AzerothZone[] = [
  // Kalimdor
  teldrassil,
  darkshore,
  moonglade,
  winterspring,
  hyjal,
  felwood,
  ashenvale,
  azshara,
  stonetalon,
  barrens,
  durotar,
  mulgore,
  desolace,
  dustwallow,
  feralas,
  thousandneedles,
  tanaris,
  ungoro,
  silithus,
  // Eastern Kingdoms
  tirisfal,
  westernplaguelands,
  easternplaguelands,
  silverpine,
  hillsbrad,
  alterac,
  hinterlands,
  arathi,
  wetlands,
  dunmorogh,
  lochmodan,
  searinggorge,
  deadwindpass,
  // riverglades,
  badlands,
  burningsteppes,
  elwynn,
  redridge,
  westfall,
  duskwood,
  swampofsorrows,
  blastedlands,
  stranglethorn,
];