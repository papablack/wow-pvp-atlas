import { desktopCapturer, DesktopCapturerSource, screen } from 'electron';

export let pixelCaptureInterval: NodeJS.Timeout | null = null;
export let pixelCaptureWindowId: string | null = null;
export let lastPixelIsPvpInstance = false;
export let lastPixelPositionAt = 0;
export let lastPlayerGuidHash = 0;
export let lastPetGuidHash = 0;
export let lastPlayerClassId = 0;
export let lastPlayerLevel = 0;
export let lastPlayerFaction: 'alliance' | 'horde' | 'contested' = 'contested';
export let lastTargetGuidHash = 0;
export let lastTargetClassId = 0;
export let lastTargetLevel = 0;
export let lastTargetFaction: 'alliance' | 'horde' | 'contested' = 'contested';
export let lastTargetIsPlayer = false;

export const PIXEL_PROTOCOL_V4_TARGET_COUNT = 64;
export const PIXEL_PROTOCOL_V4_PIXEL_COUNT = 14 + PIXEL_PROTOCOL_V4_TARGET_COUNT * 2;

export const pixelTargetMetadataByGuidHash = new Map<number, {
  classId: number;
  level: number;
  faction: 'alliance' | 'horde' | 'contested';
  capturedAt: number;
}>();

export function getPrimaryDisplayPixelSize(): { width: number; height: number } {
  const { size, scaleFactor } = screen.getPrimaryDisplay();
  return {
    width: Math.round(size.width * scaleFactor),
    height: Math.round(size.height * scaleFactor)
  };
}

export function rememberPixelTargetMetadata(
  guidHash: number,
  classId: number,
  level: number,
  faction: 'alliance' | 'horde' | 'contested'
): void {
  if (!guidHash) return;
  const previousMetadata = pixelTargetMetadataByGuidHash.get(guidHash);
  pixelTargetMetadataByGuidHash.set(guidHash, {
    classId: classId || previousMetadata?.classId || 0,
    level: level || previousMetadata?.level || 0,
    faction: faction !== 'contested' ? faction : previousMetadata?.faction ?? 'contested',
    capturedAt: Date.now()
  });

  const expiry = Date.now() - 10 * 60 * 1000;
  for (const [targetGuidHash, metadata] of pixelTargetMetadataByGuidHash) {
    if (metadata.capturedAt < expiry) pixelTargetMetadataByGuidHash.delete(targetGuidHash);
  }
  while (pixelTargetMetadataByGuidHash.size > 128) {
    const oldestGuidHash = pixelTargetMetadataByGuidHash.keys().next().value;
    if (oldestGuidHash === undefined) break;
    pixelTargetMetadataByGuidHash.delete(oldestGuidHash);
  }
}

export function capturePixelPosition(source: DesktopCapturerSource, config: any): any | null {
  const image = source.thumbnail;
  const { width, height } = image.getSize();
  const bitmap = image.toBitmap();
  const region = config.captureRegion || { x: 0, y: 0 };
  const tolerance = Math.max(0, config.colorTolerance ?? 2);
  const isMarker = (x: number, y: number): boolean => {
    const offset = (y * width + x) * 4;
    return Math.abs(bitmap[offset + 1] - 0xa7) <= tolerance &&
      Math.abs(bitmap[offset] - 0x51) <= tolerance;
  };
  let markerX = -1;
  let markerY = -1;
  const scanStartX = Math.max(0, Math.floor(region.x || 0));
  const scanStartY = Math.max(0, Math.floor(region.y || 0));
  const scanEndX = Math.min(width, scanStartX + 768);
  const scanEndY = Math.min(height, scanStartY + 512);
  search: for (let y = scanStartY; y < scanEndY; y++) {
    for (let x = scanStartX; x < scanEndX; x++) {
      if (isMarker(x, y)) {
        markerX = x;
        markerY = y;
        break search;
      }
    }
  }
  if (markerX < 0) return null;

  let tileWidth = 0;
  while (markerX + tileWidth < width && isMarker(markerX + tileWidth, markerY)) tileWidth++;
  let tileHeight = 0;
  while (markerY + tileHeight < height &&
    isMarker(markerX + Math.floor(tileWidth / 2), markerY + tileHeight)) tileHeight++;
  if (tileWidth === 0 || tileHeight === 0) return null;

  const pixelData: Array<{ r: number; g: number; b: number }> = [];
  const readPixel = (i: number): { r: number; g: number; b: number } | null => {
    const x = markerX - 5 * tileWidth + i * tileWidth + Math.floor(tileWidth / 2);
    const y = markerY + Math.floor(tileHeight / 2);
    if (x < 0 || x >= width || y < 0 || y >= height) return null;
    const offset = (y * width + x) * 4;
    return {
      r: bitmap[offset + 2],
      g: bitmap[offset + 1],
      b: bitmap[offset]
    };
  };
  for (let i = 0; i < 10; i++) {
    const pixel = readPixel(i);
    if (!pixel) return null;
    pixelData.push(pixel);
  }

  const isProtocolV2 =
    Math.abs(pixelData[9].r - 0xb2) <= tolerance &&
    Math.abs(pixelData[9].g - 0x02) <= tolerance;
  const isProtocolV3 =
    Math.abs(pixelData[9].r - 0xb3) <= tolerance &&
    Math.abs(pixelData[9].g - 0x03) <= tolerance;
  const isProtocolV4 =
    Math.abs(pixelData[9].r - 0xb4) <= tolerance &&
    Math.abs(pixelData[9].g - 0x04) <= tolerance;
  if (
    Math.abs(pixelData[5].g - 0xa7) > tolerance ||
    Math.abs(pixelData[5].b - 0x51) > tolerance ||
    (!isProtocolV2 && !isProtocolV3 && !isProtocolV4) ||
    (Math.abs(pixelData[9].b - 0xc3) > tolerance &&
      Math.abs(pixelData[9].b - 0xe3) > tolerance)
  ) {
    return null;
  }

  if (isProtocolV3 || isProtocolV4) {
    for (let i = 10; i < 14; i++) {
      const pixel = readPixel(i);
      if (!pixel) return null;
      pixelData.push(pixel);
    }
  }
  if (isProtocolV4) {
    for (let i = 14; i < PIXEL_PROTOCOL_V4_PIXEL_COUNT; i++) {
      const pixel = readPixel(i);
      if (!pixel) return null;
      pixelData.push(pixel);
    }
  }

  const mapId = pixelData[0].r * 256 + pixelData[1].r;
  const x = pixelData[2].r * 256 + pixelData[3].r;
  const y = pixelData[4].r * 256 + pixelData[5].r;
  const pixelDeathCount = 0;
  const pixelKillCount = pixelData[0].b * 256 + pixelData[1].b;
  const continentCode = pixelData[2].b;
  const continentX = (pixelData[3].g * 256 + pixelData[3].b) / 65535;
  const continentY = (pixelData[4].g * 256 + pixelData[4].b) / 65535;
  const rawX = x / 65535;
  const rawY = y / 65535;
  const playerGuidHash = pixelData[6].g * 16777216 +
    pixelData[6].b * 65536 +
    pixelData[7].r * 256 +
    pixelData[7].g;
  const petGuidHash = pixelData[7].b * 16777216 +
    pixelData[8].r * 65536 +
    pixelData[8].g * 256 +
    pixelData[8].b;
  const factionFromCode = (code: number): 'alliance' | 'horde' | 'contested' =>
    code === 1 ? 'alliance' : code === 2 ? 'horde' : 'contested';
  const targetGuidHash = isProtocolV3 || isProtocolV4
    ? pixelData[11].r * 16777216 +
      pixelData[11].g * 65536 +
      pixelData[11].b * 256 +
      pixelData[12].r
    : 0;
  const combatLogStatusCode = isProtocolV3 || isProtocolV4 ? pixelData[13].g : 0;
  const combatLogStatus: 'unknown' | 'disabled' | 'enabled' | undefined =
    !isProtocolV3 && !isProtocolV4
      ? undefined
      : combatLogStatusCode === 2
        ? 'enabled'
        : combatLogStatusCode === 1 ? 'disabled' : 'unknown';
  const hostileTargets = isProtocolV4
    ? Array.from({ length: PIXEL_PROTOCOL_V4_TARGET_COUNT }, (_, index) => {
        const first = pixelData[14 + index * 2];
        const second = pixelData[15 + index * 2];
        const guidHash = first.r * 16777216 +
          first.g * 65536 +
          first.b * 256 +
          second.r;
        const packedMetadata = second.g;
        return {
          guidHash,
          classId: packedMetadata & 0x0f,
          level: second.b,
          faction: factionFromCode((packedMetadata >> 4) & 0x03)
        };
      }).filter(target => target.guidHash !== 0)
    : [];

  return {
    mapId,
    x,
    y,
    rawX,
    rawY,
    zone: '',
    subZone: '',
    playerName: '',
    realm: '',
    faction: isProtocolV3 || isProtocolV4 ? factionFromCode(pixelData[10].g) : 'contested',
    level: isProtocolV3 || isProtocolV4 ? pixelData[10].r : 0,
    class: '',
    timestamp: Date.now(),
    source: 'pixel',
    confidence: 1,
    pixelKillCount,
    pixelDeathCount,
    continentKey: continentCode === 1 ? 'kalimdor' : continentCode === 2 ? 'azeroth' : undefined,
    continentX: continentCode === 1 || continentCode === 2 ? continentX : undefined,
    continentY: continentCode === 1 || continentCode === 2 ? continentY : undefined,
    isDead: pixelData[0].g > 127,
    isPvpInstance: pixelData[9].b === 0xe3,
    playerClassId: pixelData[6].r,
    playerGuidHash,
    petGuidHash,
    targetGuidHash,
    targetClassId: isProtocolV3 || isProtocolV4 ? pixelData[10].b : 0,
    targetLevel: isProtocolV3 || isProtocolV4 ? pixelData[12].g : 0,
    targetFaction: isProtocolV3 || isProtocolV4 ? factionFromCode(pixelData[12].b) : 'contested',
    targetIsPlayer: (isProtocolV3 || isProtocolV4) && pixelData[13].r === 1,
    hostileTargets,
    combatLogStatus
  };
}