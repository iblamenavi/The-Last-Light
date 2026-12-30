import React, { useEffect, useRef, useState } from 'react';
import { Compass, Maximize2, Minimize2 } from 'lucide-react';
import {
  COASTAL_PLATFORMS,
  COASTAL_WAYPOINTS,
  SEA_LEVEL,
  sampleCoastalHeight,
} from '../game/coastal/coastalTerrain';
import {
  sampleCombinedTerrainHeight,
  VILLAGE_BUILDINGS,
  VILLAGE_PLATFORMS,
  VILLAGE_WAYPOINTS,
} from '../game/village/villageLayout';
import {
  sampleShadowForestHeight,
  SHADOW_FOREST_PLATFORMS,
  SHADOW_FOREST_WAYPOINTS,
} from '../game/shadowForest/shadowForestLayout';
import {
  sampleSF5Height,
  SF5_PLATFORMS,
  SF5_WATER_BASIN,
  SF5_WAYPOINTS,
} from '../game/shadowForest/sf5/sf5Layout';
import {
  CS_PLATFORMS,
  CS_WATER_BODIES,
  CS_WAYPOINTS,
} from '../game/cursedSwamp/csLayout';
import type { GameEngine } from '../game/engine';

interface AurelionMinimapProps {
  engine: GameEngine | null;
  discoveredWaystones: string[];
  onOpenAtlas: () => void;
  shiftForTouch?: boolean;
}

type MapRegion = 'coast_village' | 'shadow_forest' | 'sf5_interior' | 'cursed_swamp';

const COAST_BOUNDS = { minX: -78, maxX: 338, minZ: -108, maxZ: 88 };
const FOREST_BOUNDS = { minX: 316, maxX: 1230, minZ: -28, maxZ: 74 };
const SF5_MAP_BOUNDS = { minX: 1196, maxX: 2108, minZ: -38, maxZ: 74 };
const CS_MAP_BOUNDS = { minX: 2096, maxX: 3320, minZ: -44, maxZ: 78 };

/**
 * Interactive Cartographic Minimap for Aurelion Region I.
 * Renders cached elevation contours for both Coastal+Village (west) and
 * Shadow Forest SF-4 Locations 1–5 (east), auto-switching with the player.
 */
export const AurelionMinimap: React.FC<AurelionMinimapProps> = ({
  engine,
  onOpenAtlas,
  shiftForTouch = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const coastCacheRef = useRef<HTMLCanvasElement | null>(null);
  const forestCacheRef = useRef<HTMLCanvasElement | null>(null);
  const sf5CacheRef = useRef<HTMLCanvasElement | null>(null);
  const csCacheRef = useRef<HTMLCanvasElement | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [manualRegion, setManualRegion] = useState<MapRegion | null>(null);
  const [activeRegion, setActiveRegion] = useState<MapRegion>('coast_village');
  const activeRegionRef = useRef<MapRegion>('coast_village');
  const manualRegionRef = useRef<MapRegion | null>(null);

  useEffect(() => {
    manualRegionRef.current = manualRegion;
  }, [manualRegion]);

  useEffect(() => {
    if (!engine || collapsed) return;

    const w = 156;
    const h = 92;

    const bakeCoastVillage = (): HTMLCanvasElement => {
      const off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      const octx = off.getContext('2d');
      if (octx) {
        const { minX, maxX, minZ, maxZ } = COAST_BOUNDS;
        const img = octx.createImageData(w, h);
        for (let py = 0; py < h; py++) {
          const wz = minZ + (py / (h - 1)) * (maxZ - minZ);
          for (let px = 0; px < w; px++) {
            const wx = minX + (px / (w - 1)) * (maxX - minX);
            const elev = wx < 126 ? sampleCoastalHeight(wx, wz) : sampleCombinedTerrainHeight(wx, wz);
            let r = 10;
            let g = 22;
            let b = 36;
            if (elev < SEA_LEVEL - 0.35) {
              const t = Math.max(0, Math.min(1, (SEA_LEVEL - elev) / 9));
              r = Math.round(16 - t * 9);
              g = Math.round(48 - t * 30);
              b = Math.round(68 - t * 36);
            } else if (elev < 0.8) {
              r = 148;
              g = 172;
              b = 188;
            } else if (elev < 2.6) {
              r = 76;
              g = 72;
              b = 64;
            } else if (elev < 19.0) {
              r = 54;
              g = 67;
              b = 56;
            } else if (elev < 28.0) {
              r = 68;
              g = 71;
              b = 70;
            } else {
              r = 92;
              g = 98;
              b = 112;
            }
            const idx = (py * w + px) * 4;
            img.data[idx] = r;
            img.data[idx + 1] = g;
            img.data[idx + 2] = b;
            img.data[idx + 3] = 255;
          }
        }
        octx.putImageData(img, 0, 0);

        const toPx = (wx: number, wz: number): [number, number] => [
          ((wx - minX) / (maxX - minX)) * w,
          ((wz - minZ) / (maxZ - minZ)) * h,
        ];

        for (const p of COASTAL_PLATFORMS) {
          const [x0, y0] = toPx(p.minX, p.minZ);
          const [x1, y1] = toPx(p.maxX, p.maxZ);
          octx.fillStyle = p.surface === 'wood' ? 'rgba(176,128,82,0.82)' : 'rgba(196,192,182,0.62)';
          octx.fillRect(x0, y0, Math.max(1.5, x1 - x0), Math.max(1.5, y1 - y0));
        }

        for (const p of VILLAGE_PLATFORMS) {
          if (p.isSubterranean) continue;
          const [x0, y0] = toPx(p.minX, p.minZ);
          const [x1, y1] = toPx(p.maxX, p.maxZ);
          octx.fillStyle = p.id.startsWith('bridge_') ? 'rgba(235,198,128,0.92)' : 'rgba(182,178,168,0.52)';
          octx.fillRect(x0, y0, Math.max(1.5, x1 - x0), Math.max(1.5, y1 - y0));
        }

        octx.fillStyle = 'rgba(42,32,28,0.88)';
        for (const b of VILLAGE_BUILDINGS) {
          if (b.kind === 'crypt_vault' || (b.kind === 'catacomb_entrance' && b.width > 12)) continue;
          const [bx, by] = toPx(b.x, b.z);
          octx.fillRect(bx - 1.2, by - 1.2, 2.4, 2.4);
        }

        for (const wp of COASTAL_WAYPOINTS) {
          const [mx, my] = toPx(wp.x, wp.z);
          octx.fillStyle = wp.id === 'grotto' || wp.id === 'seastack' ? '#67e8f9' : '#ffd268';
          octx.beginPath();
          octx.arc(mx, my, 2.0, 0, Math.PI * 2);
          octx.fill();
        }
        for (const wp of VILLAGE_WAYPOINTS) {
          const [mx, my] = toPx(wp.x, wp.z);
          octx.fillStyle = wp.isUnderground ? '#67e8f9' : '#ff9f43';
          octx.beginPath();
          octx.arc(mx, my, 2.0, 0, Math.PI * 2);
          octx.fill();
        }
      }
      return off;
    };

    const bakeShadowForest = (): HTMLCanvasElement => {
      const off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      const octx = off.getContext('2d');
      if (octx) {
        const { minX, maxX, minZ, maxZ } = FOREST_BOUNDS;
        const img = octx.createImageData(w, h);
        for (let py = 0; py < h; py++) {
          const wz = minZ + (py / (h - 1)) * (maxZ - minZ);
          for (let px = 0; px < w; px++) {
            const wx = minX + (px / (w - 1)) * (maxX - minX);
            const elev = sampleShadowForestHeight(wx, wz);
            let r = 20;
            let g = 30;
            let b = 34;
            if (elev < 0.0) {
              // Deep abyssal chasm beneath Fallen Tree Bridge
              r = 10;
              g = 15;
              b = 24;
            } else if (elev < 14.0) {
              // Waterfall ravine floor
              r = 22;
              g = 38;
              b = 48;
            } else if (elev < 28.0) {
              // Mossy western trail floor
              r = 34;
              g = 52;
              b = 40;
            } else if (elev < 40.0) {
              // Forest ridge & Whispering Woods valley
              r = 39;
              g = 56;
              b = 48;
            } else if (elev < 54.0) {
              // High ruins & slate cliffs
              r = 56;
              g = 64;
              b = 72;
            } else {
              // Flanking canyon crests
              r = 74;
              g = 82;
              b = 94;
            }
            const idx = (py * w + px) * 4;
            img.data[idx] = r;
            img.data[idx + 1] = g;
            img.data[idx + 2] = b;
            img.data[idx + 3] = 255;
          }
        }
        octx.putImageData(img, 0, 0);

        const toPx = (wx: number, wz: number): [number, number] => [
          ((wx - minX) / (maxX - minX)) * w,
          ((wz - minZ) / (maxZ - minZ)) * h,
        ];

        // Walkable Shadow Forest corridor, clearing, fallen tree & Hunter's Ruins
        for (const p of SHADOW_FOREST_PLATFORMS) {
          const [x0, y0] = toPx(p.minX, p.minZ);
          const [x1, y1] = toPx(p.maxX, p.maxZ);
          if (p.surface === 'bark') {
            octx.fillStyle = 'rgba(196,138,84,0.92)';
          } else if (p.isPrecision) {
            octx.fillStyle = 'rgba(245,190,110,0.95)';
          } else if (p.isOptionalDetour) {
            octx.fillStyle = 'rgba(102,196,184,0.58)';
          } else if (p.isInterior) {
            octx.fillStyle = 'rgba(156,166,184,0.78)';
          } else {
            octx.fillStyle = 'rgba(176,186,168,0.72)';
          }
          octx.fillRect(x0, y0, Math.max(1.4, x1 - x0), Math.max(1.6, y1 - y0));
        }

        // Accent line for Fallen Tree Bridge span
        const [fx0, fy0] = toPx(896, 26);
        const [fx1, fy1] = toPx(1008, 26);
        octx.strokeStyle = 'rgba(240,175,98,0.95)';
        octx.lineWidth = 2.0;
        octx.beginPath();
        octx.moveTo(fx0, fy0);
        octx.lineTo(fx1, fy1);
        octx.stroke();

        // SF-4 Waypoint markers
        for (const wp of SHADOW_FOREST_WAYPOINTS) {
          const [mx, my] = toPx(wp.x, wp.z);
          octx.fillStyle = wp.isInterior ? '#67e8f9' : '#e05a4f';
          octx.beginPath();
          octx.arc(mx, my, 2.0, 0, Math.PI * 2);
          octx.fill();
        }
      }
      return off;
    };

    const bakeSF5Interior = (): HTMLCanvasElement => {
      const off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      const octx = off.getContext('2d');
      if (octx) {
        const { minX, maxX, minZ, maxZ } = SF5_MAP_BOUNDS;
        const img = octx.createImageData(w, h);
        for (let py = 0; py < h; py++) {
          const wz = minZ + (py / (h - 1)) * (maxZ - minZ);
          for (let px = 0; px < w; px++) {
            const wx = minX + (px / (w - 1)) * (maxX - minX);
            const elev = sampleSF5Height(wx, wz);
            let r = 20;
            let g = 34;
            let b = 34;
            if (elev < 25.5) {
              r = 12; g = 32; b = 40;
            } else if (elev < 38.0) {
              r = 28; g = 46; b = 36;
            } else if (elev < 52.0) {
              r = 40; g = 56; b = 48;
            } else {
              r = 56; g = 66; b = 74;
            }
            const idx = (py * w + px) * 4;
            img.data[idx] = r;
            img.data[idx + 1] = g;
            img.data[idx + 2] = b;
            img.data[idx + 3] = 255;
          }
        }
        octx.putImageData(img, 0, 0);

        const toPx = (wx: number, wz: number): [number, number] => [
          ((wx - minX) / (maxX - minX)) * w,
          ((wz - minZ) / (maxZ - minZ)) * h,
        ];

        // Elliptical Blackwater basin
        const [bx, by] = toPx(SF5_WATER_BASIN.centerX, SF5_WATER_BASIN.centerZ);
        const rx = (SF5_WATER_BASIN.radiusX / (maxX - minX)) * w;
        const ry = (SF5_WATER_BASIN.radiusZ / (maxZ - minZ)) * h;
        octx.fillStyle = 'rgba(22,74,88,0.88)';
        octx.beginPath();
        octx.ellipse(bx, by, rx, ry, 0, 0, Math.PI * 2);
        octx.fill();

        // Winding SF-5 platforms
        for (const p of SF5_PLATFORMS) {
          const [x0, y0] = toPx(p.minX, p.minZ);
          const [x1, y1] = toPx(p.maxX, p.maxZ);
          octx.fillStyle =
            p.surface === 'heartwood' ? 'rgba(130,224,174,0.85)' :
            p.surface === 'bark' || p.surface === 'root' ? 'rgba(204,148,88,0.88)' :
            p.isInterior ? 'rgba(164,180,192,0.78)' :
            'rgba(182,194,174,0.72)';
          octx.fillRect(x0, y0, Math.max(1.4, x1 - x0), Math.max(1.4, y1 - y0));
        }

        // Heartwood Rotunda ring
        const [hx, hy] = toPx(2018, 24);
        octx.strokeStyle = 'rgba(118,242,178,0.85)';
        octx.lineWidth = 1.4;
        octx.beginPath();
        octx.ellipse(hx, hy, (36 / (maxX - minX)) * w, (36 / (maxZ - minZ)) * h, 0, 0, Math.PI * 2);
        octx.stroke();

        for (const wp of SF5_WAYPOINTS) {
          const [mx, my] = toPx(wp.x, wp.z);
          octx.fillStyle = wp.isInterior ? '#6ee7a8' : '#ffd268';
          octx.beginPath();
          octx.arc(mx, my, 2.0, 0, Math.PI * 2);
          octx.fill();
        }
      }
      return off;
    };

    const bakeCursedSwamp = () => {
      const off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      const octx = off.getContext('2d')!;
      octx.fillStyle = '#0d191c';
      octx.fillRect(0, 0, w, h);
      const { minX, maxX, minZ, maxZ } = CS_MAP_BOUNDS;
      const toPx = (wx: number, wz: number): [number, number] => [
        ((wx - minX) / (maxX - minX)) * w,
        ((wz - minZ) / (maxZ - minZ)) * h,
      ];
      for (const wb of CS_WATER_BODIES) {
        const [x0, y0] = toPx(wb.minX, wb.minZ);
        const [x1, y1] = toPx(wb.maxX, wb.maxZ);
        octx.fillStyle = wb.region === 3 ? '#2c1321' : '#163d42';
        octx.fillRect(x0, y0, x1 - x0, y1 - y0);
      }
      for (const p of CS_PLATFORMS) {
        const [x0, y0] = toPx(p.minX, p.minZ);
        const [x1, y1] = toPx(p.maxX, p.maxZ);
        octx.fillStyle = p.isPuzzleSpace ? '#2e9e97' : p.isBossArena ? '#8c2d4a' : p.region === 3 ? '#694957' : '#586d6b';
        octx.fillRect(x0, y0, Math.max(1.5, x1 - x0), Math.max(1.5, y1 - y0));
      }
      for (const wp of CS_WAYPOINTS) {
        const [wx, wy] = toPx(wp.x, wp.z);
        octx.fillStyle = wp.region === 3 ? '#ff5a7a' : '#65ece4';
        octx.beginPath();
        octx.arc(wx, wy, wp.isShowcase ? 3.2 : 2.1, 0, Math.PI * 2);
        octx.fill();
      }
      return off;
    };

    if (!coastCacheRef.current) coastCacheRef.current = bakeCoastVillage();
    if (!forestCacheRef.current) forestCacheRef.current = bakeShadowForest();
    if (!sf5CacheRef.current) sf5CacheRef.current = bakeSF5Interior();
    if (!csCacheRef.current) csCacheRef.current = bakeCursedSwamp();

    const draw = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const tel = engine.getDevLiveTelemetry();
      const autoRegion: MapRegion =
        tel.x >= 2110
          ? 'cursed_swamp'
          : tel.x >= 1214
            ? 'sf5_interior'
            : tel.x >= 332
              ? 'shadow_forest'
              : 'coast_village';
      const targetRegion = manualRegionRef.current ?? autoRegion;
      if (targetRegion !== activeRegionRef.current) {
        activeRegionRef.current = targetRegion;
        setActiveRegion(targetRegion);
      }

      const cache =
        targetRegion === 'cursed_swamp'
          ? csCacheRef.current
          : targetRegion === 'sf5_interior'
            ? sf5CacheRef.current
            : targetRegion === 'shadow_forest'
              ? forestCacheRef.current
              : coastCacheRef.current;
      if (!cache) return;
      ctx.drawImage(cache, 0, 0, w, h);

      const bounds =
        targetRegion === 'cursed_swamp'
          ? CS_MAP_BOUNDS
          : targetRegion === 'sf5_interior'
            ? SF5_MAP_BOUNDS
            : targetRegion === 'shadow_forest'
              ? FOREST_BOUNDS
              : COAST_BOUNDS;
      const rawPx = ((tel.x - bounds.minX) / (bounds.maxX - bounds.minX)) * w;
      const rawPy = ((tel.z - bounds.minZ) / (bounds.maxZ - bounds.minZ)) * h;
      const inBounds = rawPx >= 0 && rawPx <= w && rawPy >= 0 && rawPy <= h;

      if (inBounds) {
        ctx.save();
        ctx.translate(rawPx, rawPy);
        const ang = Math.atan2(Math.sin(tel.yaw), Math.cos(tel.yaw));
        ctx.rotate(-ang + Math.PI);
        ctx.fillStyle = '#ff564a';
        ctx.strokeStyle = '#fff9ee';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, -5.8);
        ctx.lineTo(4.0, 4.4);
        ctx.lineTo(0, 1.8);
        ctx.lineTo(-4.0, 4.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      ctx.strokeStyle = 'rgba(201,155,98,0.7)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(0.75, 0.75, w - 1.5, h - 1.5);
      ctx.fillStyle = '#ffd268';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('N', w * 0.5, 10);
    };

    draw();
    const id = window.setInterval(draw, 140);
    return () => window.clearInterval(id);
  }, [engine, collapsed]);

  if (!engine) return null;

  const regionLabel =
    activeRegion === 'cursed_swamp'
      ? 'Cursed Swamp'
      : activeRegion === 'sf5_interior'
        ? 'Deep Forest'
        : activeRegion === 'shadow_forest'
          ? 'Shadow Forest'
          : 'Aurelion West';
  const nextRegion: MapRegion =
    activeRegion === 'coast_village'
      ? 'shadow_forest'
      : activeRegion === 'shadow_forest'
        ? 'sf5_interior'
        : activeRegion === 'sf5_interior'
          ? 'cursed_swamp'
          : 'coast_village';
  const nextRegionLabel =
    nextRegion === 'shadow_forest'
      ? 'SF'
      : nextRegion === 'sf5_interior'
        ? 'DI'
        : nextRegion === 'cursed_swamp'
          ? 'CS'
          : 'W';

  return (
    <div
      data-aurelion-minimap="true"
      data-minimap-region={activeRegion}
      className={`pointer-events-auto fixed z-20 flex flex-col gap-1 ${
        shiftForTouch
          ? 'left-3 bottom-36 sm:left-4 [@media(max-height:500px)]:top-[68px] [@media(max-height:500px)]:right-3 [@media(max-height:500px)]:bottom-auto [@media(max-height:500px)]:left-auto'
          : 'left-3 bottom-4 sm:bottom-5 sm:left-4'
      }`}
    >
      {collapsed ? (
        <button
          type="button"
          data-minimap-toggle="true"
          aria-label="Expand minimap"
          onClick={() => setCollapsed(false)}
          className="flex cursor-pointer items-center gap-1.5 border border-[#c99b62]/65 bg-[#0e1420]/90 px-2.5 py-1.5 text-[10px] font-bold tracking-[0.12em] text-[#ffd268] uppercase shadow-[0_6px_18px_rgba(0,0,0,0.7)]"
        >
          <Compass className="h-3.5 w-3.5" />
          Map
          <Maximize2 className="h-3 w-3" />
        </button>
      ) : (
        <div className="relative overflow-hidden border border-[#c99b62]/60 bg-[#0b1019]/92 shadow-[0_10px_28px_rgba(0,0,0,0.75)]">
          <canvas
            ref={canvasRef}
            width={156}
            height={92}
            onClick={onOpenAtlas}
            className="block h-[82px] w-[140px] cursor-pointer sm:h-[92px] sm:w-[156px] [@media(max-height:500px)]:h-[74px] [@media(max-height:500px)]:w-[126px]"
          />
          <button
            type="button"
            data-minimap-toggle="true"
            aria-label="Collapse minimap"
            onClick={(e) => {
              e.stopPropagation();
              setCollapsed(true);
            }}
            className="absolute top-1 left-1 flex h-5 w-5 cursor-pointer items-center justify-center bg-[#0d121d]/85 text-[#d8cfbe] hover:text-[#ffd268]"
          >
            <Minimize2 className="h-2.5 w-2.5" />
          </button>
          <button
            type="button"
            data-minimap-atlas="true"
            aria-label="Open atlas"
            onClick={(e) => {
              e.stopPropagation();
              onOpenAtlas();
            }}
            className="absolute top-1 right-1 flex h-5 w-5 cursor-pointer items-center justify-center bg-[#0d121d]/85 text-[#ffd268] hover:bg-[#1e2638]"
          >
            <Maximize2 className="h-2.5 w-2.5" />
          </button>
          <div className="flex items-center justify-between border-t border-[#c99b62]/25 bg-[#0a0f18]/92 px-1.5 py-0.5 text-[7.5px] font-semibold tracking-wider text-[#cfc4ae] uppercase">
            <span>{regionLabel}</span>
            <button
              type="button"
              data-minimap-region-btn="true"
              aria-label="Switch minimap region"
              onClick={(e) => {
                e.stopPropagation();
                setManualRegion(nextRegion);
              }}
              className="pointer-events-auto cursor-pointer border border-[#c99b62]/40 px-1 text-[7px] text-[#ffd268] hover:bg-[#1e2638]"
            >
              {nextRegionLabel}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
