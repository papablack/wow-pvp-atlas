import { AzerothZone, FactionType, ZoneFilters } from '../models/zone.model';

export function getZoneFillColor(faction: FactionType): string {
  switch (faction) {
    case 'alliance':
      return '#2563eb';
    case 'horde':
      return '#dc2626';
    case 'contested':
      return '#d97706';
  }
}

export function getZoneStrokeColor(faction: FactionType): string {
  switch (faction) {
    case 'alliance':
      return '#60a5fa';
    case 'horde':
      return '#f87171';
    case 'contested':
      return '#fbbf24';
  }
}

export function getZoneLabelAccent(faction: FactionType): string {
  switch (faction) {
    case 'alliance':
      return '#93c5fd';
    case 'horde':
      return '#fca5a5';
    case 'contested':
      return '#fcd34d';
  }
}

export function getFactionBadgeClass(faction: FactionType): string {
  switch (faction) {
    case 'alliance':
      return 'bg-[#1e3a8a] text-[#bfdbfe] border border-[#3b82f6]';
    case 'horde':
      return 'bg-[#7f1d1d] text-[#fecaca] border border-[#ef4444]';
    case 'contested':
      return 'bg-[#78350f] text-[#fde68a] border border-[#f59e0b]';
  }
}

export function getZoneBannerStyle(faction: FactionType): string {
  switch (faction) {
    case 'alliance':
      return 'bg-[#0f172a] border-[#2563eb] text-[#dbeafe]';
    case 'horde':
      return 'bg-[#2a0e12] border-[#dc2626] text-[#fee2e2]';
    case 'contested':
      return 'bg-[#291a08] border-[#d97706] text-[#fef3c7]';
  }
}

export function getPvPRuleDescription(faction: FactionType): string {
  switch (faction) {
    case 'alliance':
      return 'Safe for Alliance • Horde flags PvP automatically';
    case 'horde':
      return 'Safe for Horde • Alliance flags PvP automatically';
    case 'contested':
      return 'Auto-Flagged PvP Zone for Both Factions';
  }
}

export function getShortZoneName(fullName: string): string {
  return fullName.split('&')[0].trim();
}

export function getStarPoints(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number
): string {
  const points: string[] = [];
  for (let i = 0; i < 10; i++) {
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = cx + r * Math.cos(angle);
    const y = cy + r * Math.sin(angle);
    points.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return points.join(' ');
}

export function isZoneVisible(zone: AzerothZone, filters: ZoneFilters): boolean {
  if (zone.faction === 'alliance' && !filters.showAlliance) return false;
  if (zone.faction === 'horde' && !filters.showHorde) return false;
  if (zone.faction === 'contested' && !filters.showContested) return false;

  if (filters.showHotspotsOnly && !zone.isHotspotZone) return false;

  if (filters.levelBracket !== 'all') {
    const [minStr, maxStr] = filters.levelBracket.split('-');
    const bMin = Number(minStr);
    const bMax = Number(maxStr);
    if (zone.maxLevel < bMin || zone.minLevel > bMax) {
      return false;
    }
  }

  const q = filters.searchQuery.trim().toLowerCase();
  if (q) {
    const matchName = zone.name.toLowerCase().includes(q);
    const matchHubs =
      zone.allianceHubs.some(h => h.toLowerCase().includes(q)) ||
      zone.hordeHubs.some(h => h.toLowerCase().includes(q)) ||
      zone.neutralHubs.some(h => h.toLowerCase().includes(q));
    const matchHotspots = zone.hotspots.some(s => s.name.toLowerCase().includes(q));
    if (!matchName && !matchHubs && !matchHotspots) return false;
  }

  return true;
}
