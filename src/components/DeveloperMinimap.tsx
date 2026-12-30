import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minus, Plus, X } from 'lucide-react';
import { DEVELOPER_LOCATIONS, type DevLocationMarker } from '../game/devLocations';
import { KINGDOM_INTERIORS } from '../game/kingdomLayout';
import { TERRACE_ZONES } from '../game/worldLayout';
import type { GameEngine } from '../game/engine';

interface DeveloperMinimapProps {
  engine: GameEngine | null;
  visible: boolean;
  expanded: boolean;
  showMarkers: boolean;
  showNpcMarkers: boolean;
  shiftUpForTouch?: boolean;
  onToggleExpanded: () => void;
  onTeleport: (loc: DevLocationMarker) => void;
}

function getMarkerColor(loc: DevLocationMarker): string {
  switch (loc.category) {
    case 'Checkpoint': return '#ffd268';
    case 'Royal Palace': return '#f05f56';
    case 'Dungeon & Crypt': return '#64d2eb';
    case 'Puzzle Room': return '#b088ff';
    case 'Village': return '#70df9e';
    case 'Interior': return '#8db8e8';
    case 'Landmark': return '#f4a261';
    default: return '#c8c0ae';
  }
}

export const DeveloperMinimap: React.FC<DeveloperMinimapProps> = ({
  engine,
  visible,
  expanded,
  showMarkers,
  showNpcMarkers,
  shiftUpForTouch = false,
  onToggleExpanded,
  onTeleport,
}) => {
  const miniCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fullCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [zoom, setZoom] = useState(1.0);
  const [hovered, setHovered] = useState<DevLocationMarker | null>(null);

  const drawWorld = (
    canvas: HTMLCanvasElement,
    mode: 'mini' | 'full',
    curZoom: number
  ) => {
    if (!engine) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const tel = engine.getDevLiveTelemetry();

    ctx.fillStyle = '#0c111b';
    ctx.fillRect(0, 0, w, h);

    // Coordinate transform
    let centerX = tel.x;
    let centerZ = tel.z;
    let scale = 1.1 * curZoom;

    if (mode === 'full') {
      centerX = -38;
      centerZ = -142;
      scale = Math.min(w / 435, h / 435) * Math.max(0.85, curZoom);
    }

    const toPx = (wx: number, wz: number): [number, number] => [
      w * 0.5 + (wx - centerX) * scale,
      h * 0.5 + (wz - centerZ) * scale,
    ];

    // 1. Real walkable slabs & roads (from TERRACE_ZONES source of truth!)
    for (let i = 0; i < TERRACE_ZONES.length; i++) {
      const z = TERRACE_ZONES[i];
      const [x1, y1] = toPx(z.minX, z.minZ);
      const [x2, y2] = toPx(z.maxX, z.maxZ);
      if (x2 < -4 || x1 > w + 4 || y2 < -4 || y1 > h + 4) continue;
      if (z.height < -1.5) ctx.fillStyle = '#1f2b3f';
      else if (z.height > 2.5) ctx.fillStyle = '#475063';
      else if (z.id.includes('sunset') || z.id.includes('hidden')) ctx.fillStyle = '#413b27';
      else if (z.id.includes('alderbrook') || z.id.includes('briarhold')) ctx.fillStyle = '#283d2c';
      else if (z.id.includes('bridge')) ctx.fillStyle = '#53627a';
      else ctx.fillStyle = '#333d52';
      ctx.fillRect(x1, y1, Math.max(1, x2 - x1), Math.max(1, y2 - y1));
    }

    // 2. Playable building interiors outlines
    ctx.strokeStyle = 'rgba(201,155,98,0.55)';
    ctx.lineWidth = mode === 'full' ? 1.2 : 0.8;
    for (let i = 0; i < KINGDOM_INTERIORS.length; i++) {
      const b = KINGDOM_INTERIORS[i];
      const [x1, y1] = toPx(b.minX, b.minZ);
      const [x2, y2] = toPx(b.maxX, b.maxZ);
      if (x2 < 0 || x1 > w || y2 < 0 || y1 > h) continue;
      ctx.strokeRect(x1, y1, Math.max(1, x2 - x1), Math.max(1, y2 - y1));
    }

    // 3. NPC & Enemy live positions
    if (showNpcMarkers) {
      for (const n of tel.npcs) {
        const [nx, ny] = toPx(n.x, n.z);
        if (nx < 0 || nx > w || ny < 0 || ny > h) continue;
        ctx.fillStyle = n.restored ? '#72e39a' : '#8fd0ff';
        ctx.beginPath();
        ctx.arc(nx, ny, mode === 'full' ? 2.8 : 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const e of tel.enemies) {
        if (e.defeated) continue;
        const [ex, ey] = toPx(e.x, e.z);
        if (ex < 0 || ex > w || ey < 0 || ey > h) continue;
        ctx.fillStyle = '#ff4b40';
        ctx.beginPath();
        ctx.arc(ex, ey, mode === 'full' ? 3.2 : 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 4. Developer Location Markers
    if (showMarkers) {
      ctx.font = mode === 'full' ? 'bold 9px sans-serif' : 'bold 8px sans-serif';
      ctx.textAlign = 'center';
      for (const loc of DEVELOPER_LOCATIONS) {
        const [mx, my] = toPx(loc.x, loc.z);
        if (mx < -8 || mx > w + 8 || my < -8 || my > h + 8) continue;
        const r = mode === 'full' ? (loc.isCheckpoint ? 5.2 : 3.8) : (loc.isCheckpoint ? 3.2 : 2.2);
        ctx.fillStyle = getMarkerColor(loc);
        ctx.beginPath();
        ctx.arc(mx, my, r, 0, Math.PI * 2);
        ctx.fill();
        if (mode === 'full') {
          ctx.strokeStyle = '#090d14';
          ctx.lineWidth = 1;
          ctx.stroke();
          if (loc.isCheckpoint || curZoom >= 1.35 || hovered?.id === loc.id) {
            const raw = loc.name
              .replace(/ \(.*\)/, '')
              .replace(' Village Square', '')
              .replace(' Hamlet Square', '')
              .replace(' Headland Plaza', '')
              .replace(' Training Yard', '')
              .replace(' Boulevard', '')
              .replace(' Courtyard', '')
              .replace(' Outpost', '')
              .replace(' Plaza', '')
              .replace('The ', '');
            const ly =
              loc.id === 'cp_alderbrook'
                ? my + 14
                : loc.id === 'cp_sunset_plains'
                  ? my + 14
                  : loc.id === 'cp_grand_market'
                    ? my + 14
                    : my - 8;
            const lx =
              loc.id === 'cp_alderbrook'
                ? mx - 12
                : loc.id === 'cp_sunset_plains'
                  ? mx + 12
                  : loc.id === 'cp_grand_market'
                    ? mx + 16
                    : loc.id === 'cp_prison_depths'
                      ? mx + 18
                      : mx;
            ctx.lineWidth = 3;
            ctx.strokeStyle = 'rgba(9,13,20,0.92)';
            ctx.strokeText(raw, lx, ly);
            ctx.fillStyle = hovered?.id === loc.id ? '#fff6dc' : '#e4ddcc';
            ctx.fillText(raw, lx, ly);
          }
        }
      }
    }

    // 5. Player Position + Facing Direction Arrow
    const [px, py] = toPx(tel.x, tel.z);
    ctx.save();
    ctx.translate(px, py);
    // Player yaw 0 = +Z (down on map), PI = -Z (up on map), +PI/2 = +X (right)
    const angle = Math.atan2(Math.sin(tel.yaw), Math.cos(tel.yaw));
    ctx.rotate(-angle + Math.PI);
    ctx.fillStyle = '#ff5447';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    const s = mode === 'full' ? 7 : 5.5;
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.68, s * 0.8);
    ctx.lineTo(0, s * 0.32);
    ctx.lineTo(-s * 0.68, s * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Subtle border
    ctx.strokeStyle = 'rgba(201,155,98,0.45)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(0.75, 0.75, w - 1.5, h - 1.5);
  };

  useEffect(() => {
    if (!visible || !engine) return;
    const draw = () => {
      if (miniCanvasRef.current && !expanded) {
        drawWorld(miniCanvasRef.current, 'mini', zoom);
      }
      if (fullCanvasRef.current && expanded) {
        drawWorld(fullCanvasRef.current, 'full', zoom);
      }
    };
    draw();
    const id = window.setInterval(draw, 110); // ~9 Hz efficient canvas redraw
    return () => window.clearInterval(id);
  });

  const handleFullCanvasPointer = (e: React.MouseEvent<HTMLCanvasElement>, click: boolean) => {
    if (!fullCanvasRef.current) return;
    const rect = fullCanvasRef.current.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * fullCanvasRef.current.width;
    const my = ((e.clientY - rect.top) / rect.height) * fullCanvasRef.current.height;
    const w = fullCanvasRef.current.width;
    const h = fullCanvasRef.current.height;
    const scale = Math.min(w / 435, h / 435) * Math.max(0.85, zoom);
    const wx = -38 + (mx - w * 0.5) / scale;
    const wz = -142 + (my - h * 0.5) / scale;

    let best: DevLocationMarker | null = null;
    let bestD = 18 / Math.max(0.8, zoom);
    for (const loc of DEVELOPER_LOCATIONS) {
      const d = Math.hypot(wx - loc.x, wz - loc.z);
      if (d < bestD) {
        bestD = d;
        best = loc;
      }
    }
    setHovered(best);
    if (click && best) {
      onTeleport(best);
      onToggleExpanded();
    }
  };

  if (!visible) return null;

  return (
    <>
      {/* Persistent compact corner minimap (Android touch friendly) */}
      {!expanded && (
        <div
          className={`pointer-events-auto fixed left-3 z-20 flex flex-col gap-1 sm:left-4 ${
            shiftUpForTouch
              ? 'bottom-36 [@media(max-height:500px)]:top-3 [@media(max-height:500px)]:bottom-auto [@media(max-height:500px)]:left-[254px]'
              : 'bottom-20 sm:bottom-5'
          }`}
        >
          <div className="relative overflow-hidden border border-[#c99b62]/50 bg-[#0b1019]/90 shadow-[0_8px_24px_rgba(0,0,0,0.65)]">
            <canvas
              ref={miniCanvasRef}
              width={132}
              height={132}
              data-dev-minimap="true"
              onClick={onToggleExpanded}
              className={`block cursor-pointer ${
                shiftUpForTouch
                  ? 'h-[112px] w-[112px] sm:h-[132px] sm:w-[132px] [@media(max-height:500px)]:h-[96px] [@media(max-height:500px)]:w-[96px]'
                  : 'h-[112px] w-[112px] sm:h-[132px] sm:w-[132px]'
              }`}
            />
            <button
              type="button"
              aria-label="Expand developer map"
              onClick={onToggleExpanded}
              className="absolute top-1 right-1 flex h-6 w-6 cursor-pointer items-center justify-center bg-[#0d121d]/80 text-[#ffd268] hover:bg-[#1e2638]"
            >
              <Maximize2 className="h-3 w-3" />
            </button>
            <div className="absolute right-1 bottom-1 flex gap-1">
              <button
                type="button"
                aria-label="Zoom out minimap"
                onClick={(e) => {
                  e.stopPropagation();
                  setZoom((z) => Math.max(0.5, +(z - 0.35).toFixed(2)));
                }}
                className="flex h-5 w-5 cursor-pointer items-center justify-center bg-[#0d121d]/85 text-[#e6dfd1] hover:text-[#ffd268]"
              >
                <Minus className="h-2.5 w-2.5" />
              </button>
              <button
                type="button"
                aria-label="Zoom in minimap"
                onClick={(e) => {
                  e.stopPropagation();
                  setZoom((z) => Math.min(3.5, +(z + 0.35).toFixed(2)));
                }}
                className="flex h-5 w-5 cursor-pointer items-center justify-center bg-[#0d121d]/85 text-[#e6dfd1] hover:text-[#ffd268]"
              >
                <Plus className="h-2.5 w-2.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Expanded Interactive Developer Teleport Map */}
      {expanded && (
        <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#06090f]/86 p-3 sm:p-5">
          <div className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden border border-[#c99b62]/60 bg-[#0e131e] shadow-[0_24px_80px_rgba(0,0,0,0.9)]">
            <div className="flex items-center justify-between border-b border-[#c99b62]/25 px-4 py-2.5">
              <div>
                <div className="font-display text-xs font-bold tracking-[0.16em] text-[#ffd268] uppercase sm:text-sm">
                  Developer World Map · Tap Marker to Teleport
                </div>
                <div className="text-[10px] text-[#c7beaa]">
                  {hovered ? `${hovered.name} (${hovered.category})` : `${DEVELOPER_LOCATIONS.length} real-world markers live`}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.85, +(z - 0.35).toFixed(2)))}
                  className="flex h-7 w-7 cursor-pointer items-center justify-center border border-[#c8bba4]/30 text-[#e6dfd1] hover:border-[#ffd268]"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2.6, +(z + 0.35).toFixed(2)))}
                  className="flex h-7 w-7 cursor-pointer items-center justify-center border border-[#c8bba4]/30 text-[#e6dfd1] hover:border-[#ffd268]"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Close expanded map"
                  onClick={onToggleExpanded}
                  className="flex h-7 w-7 cursor-pointer items-center justify-center border border-[#c8bba4]/30 text-[#e6dfd1] hover:border-[#ffd268]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <div className="flex items-center justify-center overflow-auto bg-[#0a0f18] p-2">
              <canvas
                ref={fullCanvasRef}
                width={640}
                height={520}
                data-dev-fullmap="true"
                onMouseMove={(e) => handleFullCanvasPointer(e, false)}
                onClick={(e) => handleFullCanvasPointer(e, true)}
                className="max-h-[72vh] w-full max-w-[640px] cursor-crosshair border border-[#c99b62]/25"
              />
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 border-t border-[#c99b62]/20 bg-[#0b1019] px-3 py-2 text-[9px] tracking-[0.08em] text-[#cfc5b0] uppercase">
              <span>● <span className="text-[#ffd268]">Checkpoint</span></span>
              <span>● <span className="text-[#8db8e8]">Interior</span></span>
              <span>● <span className="text-[#70df9e]">Village</span></span>
              <span>● <span className="text-[#64d2eb]">Dungeon</span></span>
              <span>● <span className="text-[#f05f56]">Palace</span></span>
              <span>● <span className="text-[#ff4b40]">Enemy</span></span>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
