import React, { useMemo, useRef, useState } from 'react';
import { Flame, Shield, Sparkles, Swords, Wind, Zap } from 'lucide-react';
import type { CombatAbilitySlot } from '../game/combatConfig';
import {
  loadMobileHudLayout,
  type MobileControlAnchor,
  type MobileControlId,
  type MobileControlItem,
  type MobileHudLayout,
} from '../game/mobileHudLayout';
import type { ParkourMode } from '../game/parkourTypes';
import type { HudSnapshot } from '../game/types';

interface MobileControlsProps {
  visible: boolean;
  layout?: MobileHudLayout;
  combat?: HudSnapshot['combat'];
  parkourMode?: ParkourMode | string;
  canInteract?: boolean;
  onInteract?: () => void;
  onMove: (right: number, forward: number) => void;
  onJumpChange: (pressed: boolean) => void;
  onSprintChange?: (pressed: boolean) => void;
  onCrouchSlideChange?: (pressed: boolean) => void;
  onParkourChange?: (pressed: boolean) => void;
  onBlockChange?: (pressed: boolean) => void;
  onAttackPress: () => void;
  onAttackRelease: () => void;
  onAttackCancel: () => void;
  onAbility: (slot: CombatAbilitySlot) => void;
}

const JOYSTICK_RADIUS = 44;

function slotIcon(slot: CombatAbilitySlot) {
  switch (slot) {
    case 'dodge':
      return <Wind className="h-4 w-4" />;
    case 'skill1':
      return <Flame className="h-4 w-4" />;
    case 'skill2':
      return <Zap className="h-4 w-4" />;
    case 'special':
      return <Shield className="h-4 w-4" />;
    case 'ultimate':
      return <Sparkles className="h-4 w-4" />;
  }
}

function slotForSkillId(id: MobileControlId): CombatAbilitySlot | null {
  switch (id) {
    case 'K':
      return 'dodge';
    case 'SKILL_1':
      return 'skill1';
    case 'SKILL_2':
      return 'skill2';
    case 'SKILL_3':
      return 'special';
    case 'SKILL_4':
      return 'ultimate';
    default:
      return null;
  }
}

function anchorStyle(anchor: MobileControlAnchor, offsetX: number, offsetY: number): React.CSSProperties {
  switch (anchor) {
    case 'bottom-left':
      return { left: offsetX, bottom: offsetY };
    case 'bottom-right':
      return { right: offsetX, bottom: offsetY };
    case 'top-left':
      return { left: offsetX, top: offsetY };
    case 'top-right':
      return { right: offsetX, top: offsetY };
  }
}

/**
 * Landscape tablet/mobile touch controls featuring:
 * - Left-side 8-direction virtual movement joystick with isolated pointerId.
 * - Real, tappable, multi-touch PC keyboard keycap buttons: SPACE, SHIFT, C, X, E, J, K.
 * - Simultaneous multi-touch tracking per button via pointerId Map (hold + release).
 * - Compact radial Skills 1/2/3/4 with circular cooldown sweeps & Ultimate energy ring.
 * - Data-driven positioning/sizing/opacity from MobileHudLayout (ready for Phase 2.5 editor).
 */
export const MobileControls: React.FC<MobileControlsProps> = ({
  visible,
  layout: layoutProp,
  combat,
  parkourMode = 'none',
  canInteract = false,
  onInteract,
  onMove,
  onJumpChange,
  onSprintChange,
  onCrouchSlideChange,
  onParkourChange,
  onBlockChange,
  onAttackPress,
  onAttackRelease,
  onAttackCancel,
  onAbility,
}) => {
  const layout = useMemo(() => layoutProp ?? loadMobileHudLayout(), [layoutProp]);
  const baseRef = useRef<HTMLDivElement | null>(null);
  const stickPointerIdRef = useRef<number | null>(null);
  // Independent pointerId per button id for simultaneous Android multi-touch
  const activePointersRef = useRef<Map<MobileControlId, number>>(new Map());
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [stickActive, setStickActive] = useState(false);
  const [pressedMap, setPressedMap] = useState<Partial<Record<MobileControlId, boolean>>>({});

  const setKeyPressedState = (id: MobileControlId, pressed: boolean) => {
    setPressedMap((prev) => {
      if (Boolean(prev[id]) === pressed) return prev;
      return { ...prev, [id]: pressed };
    });
  };

  const updateStick = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > JOYSTICK_RADIUS) {
      const s = JOYSTICK_RADIUS / dist;
      dx *= s;
      dy *= s;
    }
    setKnob({ x: dx, y: dy });
    onMove(dx / JOYSTICK_RADIUS, -dy / JOYSTICK_RADIUS);
  };

  const trySetPointerCapture = (el: HTMLElement, pointerId: number) => {
    try {
      if (typeof el.setPointerCapture === 'function') {
        el.setPointerCapture(pointerId);
      }
    } catch {
      // Ignore NotFoundError on synthetic pointer events or released touch ids
    }
  };

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (stickPointerIdRef.current !== null) return;
    stickPointerIdRef.current = e.pointerId;
    setStickActive(true);
    trySetPointerCapture(e.currentTarget, e.pointerId);
    updateStick(e.clientX, e.clientY);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (stickPointerIdRef.current !== e.pointerId) return;
    updateStick(e.clientX, e.clientY);
  };

  const handleStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (stickPointerIdRef.current !== e.pointerId) return;
    stickPointerIdRef.current = null;
    setStickActive(false);
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const handleControlDown = (item: MobileControlItem) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (activePointersRef.current.has(item.id)) return;
    activePointersRef.current.set(item.id, e.pointerId);
    setKeyPressedState(item.id, true);
    trySetPointerCapture(e.currentTarget, e.pointerId);

    switch (item.id) {
      case 'SPACE':
        onJumpChange(true);
        break;
      case 'SHIFT':
        onSprintChange?.(true);
        break;
      case 'C':
        onCrouchSlideChange?.(true);
        break;
      case 'X':
        onParkourChange?.(true);
        break;
      case 'Q':
        onBlockChange?.(true);
        break;
      case 'E':
        onInteract?.();
        break;
      case 'J':
        onAttackPress();
        break;
      case 'K':
        onAbility('dodge');
        break;
      case 'SKILL_1':
      case 'SKILL_2':
      case 'SKILL_3':
      case 'SKILL_4': {
        const slot = slotForSkillId(item.id);
        if (slot) onAbility(slot);
        break;
      }
    }
  };

  const releaseControl = (id: MobileControlId, cancelled: boolean) => {
    activePointersRef.current.delete(id);
    setKeyPressedState(id, false);
    switch (id) {
      case 'SPACE':
        onJumpChange(false);
        break;
      case 'SHIFT':
        onSprintChange?.(false);
        break;
      case 'C':
        onCrouchSlideChange?.(false);
        break;
      case 'X':
        onParkourChange?.(false);
        break;
      case 'Q':
        onBlockChange?.(false);
        break;
      case 'J':
        if (cancelled) onAttackCancel();
        else onAttackRelease();
        break;
      default:
        break;
    }
  };

  const handleControlUp = (id: MobileControlId, cancelled: boolean) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (activePointersRef.current.get(id) !== e.pointerId) return;
    releaseControl(id, cancelled);
  };

  const getSlot = (slot: CombatAbilitySlot) => combat?.slots.find((s) => s.slot === slot);
  const isCharging = Boolean(combat?.isCharging);
  const chargeProgress = combat?.chargeProgress ?? 0;
  const chargeLevel = combat?.chargeLevel ?? 0;
  const ultPct = combat ? Math.min(1, combat.ultimate / Math.max(1, combat.maxUltimate)) : 0;
  const ultReady = ultPct >= 1;
  const atkAccent = combat?.accentHex ?? '#ff7a2c';

  const renderKeycap = (item: MobileControlItem) => {
    const isPressed = Boolean(pressedMap[item.id]);
    const isAttack = item.id === 'J';
    const isInteract = item.id === 'E';
    const isDodge = item.id === 'K';
    const dodgeSlot = isDodge ? getSlot('dodge') : undefined;
    const dodgeCooldown = dodgeSlot && dodgeSlot.cooldown > 0.05 ? dodgeSlot.cooldown : 0;

    const widthPx = Math.round(item.sizePx * (item.widthScale ?? 1));
    const heightPx = item.sizePx;
    const isWide = (item.widthScale ?? 1) > 1.35;

    const borderColor = isAttack
      ? chargeLevel >= 3
        ? '#ffe066'
        : isCharging || isPressed
          ? atkAccent
          : 'rgba(227,199,154,0.88)'
      : isInteract && canInteract
        ? '#ffd268'
        : isPressed
          ? '#ffd268'
          : 'rgba(202,190,170,0.68)';

    const topGlow =
      isInteract && canInteract
        ? '0 0 18px rgba(255,210,104,0.55)'
        : isAttack && chargeLevel >= 3
          ? '0 0 22px rgba(255,215,90,0.85)'
          : isPressed
            ? '0 2px 6px rgba(0,0,0,0.85), inset 0 1px 0 rgba(255,235,190,0.45)'
            : '0 6px 0 rgba(10,12,18,0.92), 0 9px 18px rgba(0,0,0,0.62), inset 0 1px 0 rgba(255,244,222,0.28)';

    return (
      <button
        key={item.id}
        type="button"
        data-mobile-key={item.id}
        data-combat-slot={isAttack ? 'attack' : isDodge ? 'dodge' : undefined}
        aria-label={`${item.keyLabel} — ${item.actionName}`}
        onPointerDown={handleControlDown(item)}
        onPointerUp={handleControlUp(item.id, false)}
        onPointerCancel={handleControlUp(item.id, true)}
        style={{
          ...anchorStyle(item.anchor, item.offsetX, item.offsetY),
          width: widthPx,
          height: heightPx,
          opacity: item.opacity,
          borderColor,
          boxShadow: topGlow,
          transform: isPressed ? 'translateY(4px) scale(0.96)' : 'translateY(0)',
        }}
        className={`touch-game pointer-events-auto fixed z-20 flex cursor-pointer flex-col items-center justify-center rounded-md border-2 bg-gradient-to-b transition-[transform,box-shadow,border-color] duration-75 select-none ${
          isPressed
            ? 'from-[#3a2d1d]/94 to-[#221911]/96 text-[#fff2d2]'
            : isInteract && canInteract
              ? 'from-[#332717]/94 to-[#1b140d]/96 text-[#ffe29a]'
              : isAttack
                ? 'from-[#31221a]/94 to-[#181111]/96 text-[#f8ead0]'
                : 'from-[#242a38]/92 to-[#131722]/94 text-[#efe7d8]'
        }`}
      >
        {/* Inner beveled keycap dish */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-[3px] rounded-[4px] border border-white/10"
        />

        {/* Charge progress bar inside J Attack keycap when holding for heavy */}
        {isAttack && isCharging && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[3px] left-[3px] h-[3px] rounded-full transition-[width] duration-75"
            style={{
              width: `calc(${Math.round(chargeProgress * 100)}% - 6px)`,
              backgroundColor: chargeLevel >= 3 ? '#ffe066' : atkAccent,
            }}
          />
        )}

        {isAttack && (
          <Swords
            aria-hidden="true"
            className="pointer-events-none absolute top-[6px] right-[6px] h-3 w-3 opacity-80 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]"
            style={{ color: chargeLevel >= 3 ? '#ffe066' : isCharging ? atkAccent : '#f5e7cb' }}
          />
        )}

        <span
          className={`relative z-10 font-display font-extrabold tracking-[0.08em] uppercase leading-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${
            isWide ? 'text-[11px]' : isAttack ? 'text-[17px]' : 'text-[14px]'
          }`}
        >
          {item.keyLabel}
        </span>

        <span className="relative z-10 mt-0.5 text-[7px] font-bold tracking-[0.08em] text-[#cfc3ae]/88 uppercase leading-none">
          {isAttack && isCharging
            ? chargeLevel >= 3
              ? 'MAX!'
              : `CHG ${chargeLevel}`
            : dodgeCooldown > 0
              ? `${dodgeCooldown.toFixed(1)}s`
              : item.id === 'J'
                ? combat?.counterReady
                  ? 'COUNTER!'
                  : combat?.cleaveActive
                    ? 'CLEAVE'
                    : 'ATK'
                : item.id === 'SPACE'
                  ? parkourMode === 'chain_swing' || parkourMode === 'pole_swing' || parkourMode === 'rope_swing'
                    ? 'LAUNCH'
                    : parkourMode === 'chimney_climb'
                      ? 'PUSH / EXIT'
                      : parkourMode === 'banner_hang' || parkourMode === 'tool_climb' || parkourMode === 'handhold_climb'
                        ? 'LEAP'
                        : parkourMode === 'long_jump'
                          ? 'AIRBORNE'
                          : 'JUMP / CLIMB'
                  : item.id === 'SHIFT'
                    ? 'SPRINT'
                    : item.id === 'C'
                      ? parkourMode === 'banner_hang'
                        ? 'DROP'
                        : parkourMode === 'handhold_climb' || parkourMode === 'chimney_climb' || parkourMode === 'tool_climb'
                          ? 'LET GO'
                          : 'SLIDE'
                      : item.id === 'X'
                        ? parkourMode === 'handhold_climb'
                          ? 'CLIMB'
                          : parkourMode === 'corner_wrap'
                            ? 'CORNER'
                            : parkourMode === 'chimney_climb'
                              ? 'CHIMNEY'
                              : parkourMode === 'banner_hang'
                                ? 'BANNER'
                                : parkourMode === 'chain_swing'
                                  ? 'CHAIN'
                                  : parkourMode === 'tool_climb'
                                    ? 'PICK'
                                    : 'GRAB'
                        : item.id === 'Q'
                          ? combat?.parryWindowActive
                            ? 'PARRY!'
                            : combat?.parryFailedRecovery
                              ? 'RECOV'
                              : combat?.isBlocking
                                ? 'GUARD'
                                : 'BLOCK'
                          : item.id === 'E'
                            ? combat?.finisherAvailable
                              ? 'FINISH!'
                              : 'USE'
                            : 'DODGE'}
        </span>

        {dodgeCooldown > 0 && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-md bg-[#090c14]/60 text-[11px] font-extrabold text-[#fff4d6] tabular-nums">
            {dodgeCooldown.toFixed(1)}
          </span>
        )}
      </button>
    );
  };

  const renderRoundSkill = (item: MobileControlItem) => {
    const slotKey = slotForSkillId(item.id);
    if (!slotKey) return null;
    const slotInfo = getSlot(slotKey);
    const isUlt = slotKey === 'ultimate';
    const onCooldown = Boolean(slotInfo && !isUlt && slotInfo.cooldown > 0.05);
    const energyLow = Boolean(slotInfo && !isUlt && slotInfo.reason === 'energy_low');
    const sizePx = item.sizePx;
    const radius = sizePx * 0.44;
    const circ = 2 * Math.PI * radius;
    const progress = isUlt
      ? ultPct
      : slotInfo && slotInfo.maxCooldown > 0
        ? Math.max(0, Math.min(1, 1 - slotInfo.cooldown / slotInfo.maxCooldown))
        : 1;
    const strokeOffset = circ * (1 - progress);
    const isPressed = Boolean(pressedMap[item.id]);

    return (
      <button
        key={item.id}
        type="button"
        data-mobile-key={item.id}
        data-combat-slot={slotKey}
        aria-label={`${slotInfo?.name ?? item.actionName} (${item.keyLabel})`}
        onPointerDown={handleControlDown(item)}
        onPointerUp={handleControlUp(item.id, false)}
        onPointerCancel={handleControlUp(item.id, true)}
        style={{
          ...anchorStyle(item.anchor, item.offsetX, item.offsetY),
          width: sizePx,
          height: sizePx,
          opacity: item.opacity,
          transform: isPressed ? 'scale(0.92)' : 'scale(1)',
        }}
        className={`touch-game pointer-events-auto fixed z-20 flex cursor-pointer flex-col items-center justify-center rounded-full border-2 bg-[#12131c]/86 shadow-[0_6px_16px_rgba(0,0,0,0.62)] transition-transform select-none ${
          isUlt && ultReady
            ? 'animate-pulse border-[#ffe078] shadow-[0_0_20px_rgba(72,168,255,0.75)]'
            : slotInfo?.ready
              ? 'border-[#d6be96]/70'
              : 'border-[#6d6558]/45 opacity-75'
        }`}
      >
        <svg
          width={sizePx}
          height={sizePx}
          className="pointer-events-none absolute inset-0 -rotate-90"
          aria-hidden="true"
        >
          <circle
            cx={sizePx / 2}
            cy={sizePx / 2}
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth={isUlt ? 3.5 : 2.2}
          />
          <circle
            cx={sizePx / 2}
            cy={sizePx / 2}
            r={radius}
            fill="none"
            stroke={isUlt ? (ultReady ? '#ffe078' : '#48a8ff') : (slotInfo?.accentHex ?? '#d6be96')}
            strokeWidth={isUlt ? 3.5 : 2.2}
            strokeDasharray={circ}
            strokeDashoffset={strokeOffset}
            strokeLinecap="round"
          />
        </svg>

        <span
          className="relative z-10 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]"
          style={{ color: onCooldown || energyLow ? '#9ca3af' : (slotInfo?.accentHex ?? '#f5e7cb') }}
        >
          {slotIcon(slotKey)}
        </span>

        <span className="pointer-events-none absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-sm border border-[#c99b62]/70 bg-[#0d111a]/95 text-[8px] font-bold text-[#ffd268]">
          {item.keyLabel}
        </span>

        {onCooldown && slotInfo && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-full bg-[#090c14]/60 text-[10px] font-extrabold text-[#fff4d6] tabular-nums">
            {slotInfo.cooldown.toFixed(1)}
          </span>
        )}
      </button>
    );
  };

  if (!visible) return null;

  return (
    <div
      data-mobile-controls-root="true"
      className="pointer-events-none fixed inset-0 z-20"
    >
      {/* LEFT: 8-Direction Virtual Movement Joystick */}
      <div
        ref={baseRef}
        role="application"
        data-mobile-joystick="true"
        aria-label="Movement joystick"
        onPointerDown={handleStickDown}
        onPointerMove={handleStickMove}
        onPointerUp={handleStickUp}
        onPointerCancel={handleStickUp}
        style={{
          left: 20,
          bottom: 20,
          width: layout.joystickSizePx,
          height: layout.joystickSizePx,
          opacity: layout.joystickOpacity,
        }}
        className="touch-game pointer-events-auto fixed z-20 flex items-center justify-center rounded-full border-2 border-[#c8bba4]/45 bg-[#11151f]/70 shadow-[0_8px_28px_rgba(0,0,0,0.58)] select-none"
      >
        <div className="pointer-events-none h-[72%] w-[72%] rounded-full border border-[#c8bba4]/22" />
        <div
          className="pointer-events-none absolute h-11 w-11 rounded-full border-2 bg-[#252a38]/94 shadow-[0_4px_14px_rgba(0,0,0,0.68)]"
          style={{
            transform: `translate(${knob.x}px, ${knob.y}px)`,
            borderColor: stickActive ? atkAccent : 'rgba(227,215,195,0.68)',
          }}
        />
      </div>

      {/* Data-driven PC-keycap buttons (SPACE, SHIFT, C, X, E, J, K) & radial Skills (1, 2, 3, 4) */}
      {layout.controls.map((item) => {
        if (!item.visible) return null;
        return item.shape === 'keycap' ? renderKeycap(item) : renderRoundSkill(item);
      })}
    </div>
  );
};
