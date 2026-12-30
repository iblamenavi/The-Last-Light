import { useEffect, useRef, useState } from 'react';
import { AnimationImportPreview } from './components/AnimationImportPreview';
import { AurelionMinimap } from './components/AurelionMinimap';
import { CharacterPreview } from './components/CharacterPreview';
import { CombatDamageLayer } from './components/CombatDamageLayer';
import { CoopLobbyOverlay, CoopPartyStrip } from './components/CoopLobbyOverlay';
import { DeveloperMinimap } from './components/DeveloperMinimap';
import { DeveloperPanel } from './components/DeveloperPanel';
import { GameHud } from './components/GameHud';
import { KingdomMapOverlay } from './components/KingdomMapOverlay';
import { MobileControls } from './components/MobileControls';
import { OfflineIndicator } from './components/OfflineIndicator';
import { SettingsModal } from './components/SettingsModal';
import {
  auth,
  formatFirebaseAuthError,
  getFreshIdToken,
  onAuthStateChanged,
  signInWithGoogle,
  signOutUser,
  testConnection,
  toAuthUserSummary,
  type AuthUserSummary,
} from './firebase';
import { CoopClient, type CoopClientUiState } from './game/coopClient';
import { GameEngine } from './game/engine';
import {
  CAMERA_ZOOM_STEP,
  computeSharpnessKernel,
  computeTemperatureColorMatrix,
  createDefaultGameSettings,
  loadGameSettings,
  resetSettingsCategory,
  saveGameSettings,
  type GameSettings,
  type SettingsTabId,
} from './game/gameSettings';
import type { HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  locomotion: 'idle',
  speed: 0,
  grounded: true,
  muted: false,
  touchControlsVisible: false,
  zoneName: 'Ruined Courtyard',
  shardsCollected: 0,
  shardsTotal: 21,
  discoveredZones: 1,
  zonesTotal: 35,
  questStage: 1,
  questTotal: 14,
  questObjective: 'Report to Captain Halen & clear the Gate Sentinel',
  npcsHelped: 0,
  enemiesCleared: 0,
  enemiesTotal: 8,
  palaceUnsealed: false,
  kingdomMapOpen: false,
};

const INITIAL_COOP_STATE: CoopClientUiState = {
  socketStatus: 'idle',
  authStatus: 'unauthenticated',
  localPlayerId: null,
  room: null,
  rttMs: null,
  lastError: null,
  roomClosedReason: null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const coopRef = useRef<CoopClient | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [coopState, setCoopState] = useState<CoopClientUiState>(INITIAL_COOP_STATE);
  const [coopLobbyOpen, setCoopLobbyOpen] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUserSummary | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [settings, setSettings] = useState<GameSettings>(() => loadGameSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [, setDevTick] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('preview') === '1';
  });
  const [animPreviewOpen, setAnimPreviewOpen] = useState<boolean>(() => {
    if (!import.meta.env.DEV) return false;
    const params = new URLSearchParams(window.location.search);
    return params.get('anim_preview') === '1';
  });

  const handleSettingsChange = (next: GameSettings) => {
    setSettings(next);
    saveGameSettings(next);
    engineRef.current?.applyGameSettings(next);
  };

  const handleResetCategory = (category: SettingsTabId) => {
    handleSettingsChange(resetSettingsCategory(settings, category));
  };

  const handleResetAllSettings = () => {
    handleSettingsChange(createDefaultGameSettings());
  };

  useEffect(() => {
    void testConnection();
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setAuthUser(toAuthUserSummary(user));
        setAuthError(null);
      } else {
        setAuthUser(null);
        // Tear down any active co-op socket if the user signs out
        coopRef.current?.disconnect();
        engineRef.current?.endCoopSession();
      }
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const user = await signInWithGoogle();
      setAuthUser(toAuthUserSummary(user));
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleSignOut = async () => {
    setAuthError(null);
    coopRef.current?.leaveRoom();
    coopRef.current?.disconnect();
    engineRef.current?.endCoopSession();
    try {
      await signOutUser();
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
    }
  };

  useEffect(() => {
    if (previewOpen || animPreviewOpen) return;
    const container = mountRef.current;
    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const devAutostart = import.meta.env.DEV && params.get('autostart') === '1';

    const coopClient = new CoopClient({
      getIdToken: (forceRefresh) => getFreshIdToken(forceRefresh),
      onUiState: (next) => {
        setCoopState(next);
        if (next.room && next.room.phase === 'playing') {
          engineRef.current?.syncCoopRoster(next.room.players, next.room.hostPlayerId);
        }
      },
      onGameStarted: (room) => {
        const localId = coopClient.getLocalPlayerId();
        if (!localId) return;
        setCoopLobbyOpen(false);
        engineRef.current?.beginCoopSession(localId, room);
      },
      onRemoteStateBatch: (states) => {
        engineRef.current?.applyRemoteCoopStateBatch(states);
      },
      onRemoteAction: (event) => {
        engineRef.current?.applyRemoteCoopAction(event);
      },
      onWorldSnapshot: (snapshot) => {
        engineRef.current?.applyCoopWorldSnapshot(snapshot);
      },
      onWorldEnemyUpdate: (enemy) => {
        engineRef.current?.applyCoopEnemyState(enemy, true);
      },
      onWorldEnemySyncBatch: (enemies) => {
        engineRef.current?.applyCoopEnemySyncBatch(enemies);
      },
      onWorldPuzzleUpdate: (puzzle) => {
        engineRef.current?.applyCoopPuzzleState(puzzle);
      },
      onWorldCheckpointUpdate: (checkpoint) => {
        engineRef.current?.applyCoopCheckpointState(checkpoint);
      },
      onWorldEncounterReset: () => {
        engineRef.current?.applyCoopEncounterReset();
      },
      onPlayerPresence: (playerId, _heroId, status) => {
        engineRef.current?.updateRemoteCoopPresence(playerId, status);
      },
      onRoomClosed: () => {
        engineRef.current?.endCoopSession();
        setCoopLobbyOpen(true);
      },
    });
    coopRef.current = coopClient;

    try {
      const engine = new GameEngine(
        container,
        (snapshot) => {
          setHud(snapshot);
          if (typeof snapshot.cameraZoomDistance === 'number') {
            setSettings((prev) =>
              Math.abs(prev.camera.zoomDistance - snapshot.cameraZoomDistance!) < 0.05
                ? prev
                : { ...prev, camera: { ...prev.camera, zoomDistance: snapshot.cameraZoomDistance! } }
            );
          }
        },
        devAutostart ? 'playing' : 'title'
      );
      engine.setCoopCallbacks(
        (state) => coopClient.sendPlayerState(state),
        (payload) => coopClient.sendPlayerAction(payload),
        {
          onEnemyDamage: (payload) => coopClient.sendEnemyDamage(payload),
          onEnemySyncBatch: (enemies) => coopClient.sendEnemySyncBatch(enemies),
          onPuzzleInteract: (payload) => coopClient.sendPuzzleInteract(payload),
          onCheckpointActivate: (checkpointId) => coopClient.sendCheckpointActivate(checkpointId),
          onEncounterReset: () => coopClient.sendEncounterReset(),
        }
      );
      engine.applyGameSettings(loadGameSettings());
      engineRef.current = engine;
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to initialize the 3D scene in this browser.'
      );
    }

    return () => {
      coopClient.disconnect();
      coopRef.current = null;
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, [previewOpen, animPreviewOpen]);

  if (import.meta.env.DEV && animPreviewOpen) {
    return (
      <AnimationImportPreview
        onBack={() => {
          setAnimPreviewOpen(false);
          setHud(INITIAL_HUD);
        }}
      />
    );
  }

  if (previewOpen) {
    return (
      <CharacterPreview
        onBack={() => {
          setPreviewOpen(false);
          setHud(INITIAL_HUD);
        }}
      />
    );
  }

  if (error) {
    return (
      <main className="flex h-full w-full items-center justify-center bg-[#11151d] p-6 text-center text-[#ebe5d8]">
        <div className="max-w-sm border border-[#c99b62]/40 bg-[#171c27] p-6">
          <h1 className="font-display text-xl font-bold tracking-[0.12em] uppercase">
            3D View Unavailable
          </h1>
          <p className="mt-2 text-sm text-[#c7bfae]">{error}</p>
        </div>
      </main>
    );
  }

  const sharpEnabled = Math.abs(settings.colorGrading.sharpness) >= 0.02;
  const tempEnabled = Math.abs(settings.colorGrading.temperature) >= 0.02;

  return (
    <main className="touch-game relative h-full w-full overflow-hidden bg-[#11151d]">
      {/* Zero-pass SVG filter defs applied strictly to WebGL <canvas> when sharpness/temperature active */}
      <svg width="0" height="0" aria-hidden="true" className="pointer-events-none fixed">
        <defs>
          <filter id="abyssal-color-grade" colorInterpolationFilters="sRGB">
            {tempEnabled && (
              <feColorMatrix
                type="matrix"
                values={computeTemperatureColorMatrix(settings.colorGrading.temperature)}
              />
            )}
            {sharpEnabled && (
              <feConvolveMatrix
                order="3"
                preserveAlpha="true"
                kernelMatrix={computeSharpnessKernel(settings.colorGrading.sharpness)}
              />
            )}
          </filter>
        </defs>
      </svg>

      {/* Isolated WebGL canvas container outside sibling HUD overlays */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      <GameHud
        hud={hud}
        settingsOpen={settingsOpen}
        onStart={() => setCoopLobbyOpen(true)}
        onOpenCoopLobby={() => setCoopLobbyOpen(true)}
        onOpenPreview={() => setPreviewOpen(true)}
        onPause={() => engineRef.current?.pause()}
        onResume={() => engineRef.current?.resume()}
        onReset={() => engineRef.current?.resetPlayer()}
        onTitle={() => {
          coopRef.current?.leaveRoom();
          engineRef.current?.endCoopSession();
        }}
        onToggleMute={() => engineRef.current?.toggleMute()}
        onToggleTouch={() => engineRef.current?.toggleTouchControls()}
        onToggleMap={() => engineRef.current?.toggleKingdomMap()}
        onToggleSettings={() => setSettingsOpen((o) => !o)}
        onZoomIn={() => {
          const next = engineRef.current?.adjustCameraZoom(-CAMERA_ZOOM_STEP);
          if (typeof next === 'number') {
            handleSettingsChange({ ...settings, camera: { ...settings.camera, zoomDistance: next } });
          }
        }}
        onZoomOut={() => {
          const next = engineRef.current?.adjustCameraZoom(CAMERA_ZOOM_STEP);
          if (typeof next === 'number') {
            handleSettingsChange({ ...settings, camera: { ...settings.camera, zoomDistance: next } });
          }
        }}
        onToggleCameraMode={() => engineRef.current?.toggleCameraMode()}
        onJumpWaypoint={(id) => engineRef.current?.teleportCoastalWaypoint(id)}
        onCompanionPrimary={() => engineRef.current?.callOrGreetByakko()}
        onCompanionRest={() => engineRef.current?.toggleByakkoRest()}
        onCompanionRoar={() => engineRef.current?.roarByakko()}
        onRespawnEncounter={() => engineRef.current?.respawnEncounter()}
      />

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onChange={handleSettingsChange}
        onResetCategory={handleResetCategory}
        onResetAll={handleResetAllSettings}
      />

      <CoopLobbyOverlay
        open={coopLobbyOpen}
        coopState={coopState}
        authReady={authReady}
        authUser={authUser}
        authBusy={authBusy}
        authError={authError}
        onGoogleSignIn={() => void handleGoogleSignIn()}
        onGoogleSignOut={() => void handleGoogleSignOut()}
        onClose={() => setCoopLobbyOpen(false)}
        onCreateRoom={(name) => void coopRef.current?.createRoom(name).catch(() => {})}
        onJoinRoom={(code, name) => void coopRef.current?.joinRoom(code, name).catch(() => {})}
        onSelectHero={(heroId) => coopRef.current?.selectHero(heroId)}
        onToggleReady={() => {
          const me = coopState.room?.players.find((p) => p.playerId === coopState.localPlayerId);
          coopRef.current?.setReady(!(me?.ready ?? false));
        }}
        onStartGame={() => coopRef.current?.startGame()}
        onLeaveRoom={() => {
          coopRef.current?.leaveRoom();
          if (hud.phase === 'playing') {
            engineRef.current?.endCoopSession();
          }
        }}
        onCloseRoom={() => coopRef.current?.closeRoom()}
        onClearError={() => {
          setAuthError(null);
          coopRef.current?.clearError();
        }}
      />

      {hud.phase === 'playing' && (
        <CoopPartyStrip
          coopState={coopState}
          onLeave={() => {
            coopRef.current?.leaveRoom();
            engineRef.current?.endCoopSession();
            setCoopLobbyOpen(true);
          }}
        />
      )}

      {hud.phase === 'playing' && <CombatDamageLayer popups={hud.damagePopups} />}

      {hud.phase === 'playing' && (
        <KingdomMapOverlay
          open={Boolean(hud.kingdomMapOpen)}
          onClose={() => engineRef.current?.toggleKingdomMap()}
          currentStage={hud.questStage ?? 1}
          completedStage={engineRef.current?.getMapInfo().completedStage ?? 0}
          objective={hud.questObjective ?? ''}
          npcsHelped={hud.npcsHelped ?? 0}
          enemiesCleared={hud.enemiesCleared ?? 0}
          enemiesTotal={hud.enemiesTotal ?? 8}
          shardsCollected={hud.shardsCollected}
          shardsTotal={hud.shardsTotal}
          zoneName={hud.zoneName}
          playerPos={
            engineRef.current
              ? {
                  x: engineRef.current.getMapInfo().playerX,
                  z: engineRef.current.getMapInfo().playerZ,
                }
              : undefined
          }
          aurelion={hud.aurelion}
          onFastTravel={(wsId) => engineRef.current?.fastTravelToWaystone(wsId)}
        />
      )}

      {hud.phase === 'playing' &&
        !hud.kingdomMapOpen &&
        !engineRef.current?.getDevState().minimapExpanded && (
          <AurelionMinimap
            engine={engineRef.current}
            discoveredWaystones={hud.aurelion?.discoveredWaystones ?? []}
            shiftForTouch={hud.touchControlsVisible}
            onOpenAtlas={() => engineRef.current?.toggleKingdomMap()}
          />
        )}

      {hud.phase === 'playing' && engineRef.current?.isDevAvailable() && (
        <>
          <DeveloperMinimap
            engine={engineRef.current}
            visible={
              engineRef.current.getDevState().minimapExpanded &&
              !hud.kingdomMapOpen
            }
            expanded={engineRef.current.getDevState().minimapExpanded}
            showMarkers={engineRef.current.getDevState().showMarkers}
            showNpcMarkers={engineRef.current.getDevState().showNpcMarkers}
            shiftUpForTouch={hud.touchControlsVisible}
            onToggleExpanded={() => {
              engineRef.current?.toggleDevFlag('minimapExpanded');
              setDevTick((t) => t + 1);
            }}
            onTeleport={(loc) => {
              engineRef.current?.teleportToLocation(loc);
              setDevTick((t) => t + 1);
            }}
          />
          <DeveloperPanel
            engine={engineRef.current}
            dev={engineRef.current.getDevState()}
            onRefresh={() => setDevTick((t) => t + 1)}
          />
        </>
      )}

      {hud.phase === 'playing' &&
        !hud.kingdomMapOpen &&
        hud.cameraMode !== 'overview' &&
        !engineRef.current?.getDevState().minimapExpanded && (
          <MobileControls
            visible={hud.touchControlsVisible}
            combat={hud.combat}
            parkourMode={hud.parkour?.mode}
            canInteract={Boolean(hud.promptLabel)}
            onInteract={() => engineRef.current?.interact()}
            onMove={(r, f) => engineRef.current?.setVirtualMove(r, f)}
            onJumpChange={(pressed) => engineRef.current?.setVirtualJump(pressed)}
            onSprintChange={(pressed) => engineRef.current?.setVirtualSprint(pressed)}
            onCrouchSlideChange={(pressed) => engineRef.current?.setVirtualCrouchSlide(pressed)}
            onParkourChange={(pressed) => engineRef.current?.setVirtualParkour(pressed)}
            onBlockChange={(pressed) => engineRef.current?.setVirtualBlock(pressed)}
            onAttackPress={() => engineRef.current?.attackPress()}
            onAttackRelease={() => engineRef.current?.attackRelease()}
            onAttackCancel={() => engineRef.current?.attackCancel()}
            onAbility={(slot) => engineRef.current?.useCombatAbility(slot)}
          />
        )}

      <OfflineIndicator />
    </main>
  );
}
