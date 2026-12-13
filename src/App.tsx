import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameHUD, type HudSnapshot } from './components/GameHUD';
import {
  type GarageTab,
  GarageWorkshop,
  MapStoreModal,
} from './components/GarageModal';
import {
  GameOverModal,
  LevelCompleteModal,
  PauseModal,
} from './components/StatusModals';
import { TitleScreen } from './components/TitleScreen';
import { gameAudio } from './game/audio';
import { createInitialCarState, stepCarPhysics } from './game/physics';
import { CameraState, ParticlePool, renderGameScene } from './game/renderer';
import { loadSaveData, persistSaveData } from './game/storage';
import { buildWorldStage, type WorldStageData } from './game/terrain';
import type {
  AirSensitivity,
  CarPhysicsState,
  DriverId,
  DrivingSettings,
  FloatingPopup,
  GamePhase,
  InputState,
  RunSummary,
  SaveData,
  StageId,
  StuntCallout,
  UpgradeKey,
  VehicleCustomStyle,
  VehicleId,
} from './game/types';
import {
  computeVehicleStats,
  DRIVER_SPECS,
  getLevelBonusCoins,
  getLevelTargetM,
  getUpgradeCost,
  MAX_UPGRADE_LEVEL,
  STAGE_CONFIGS,
  VEHICLE_SPECS,
} from './game/vehicles';

const AIR_TILT_SCALE: Record<AirSensitivity, number> = {
  smooth: 0.72,
  normal: 1.0,
  pro: 1.32,
};

interface SimRuntime {
  phase: GamePhase;
  world: WorldStageData;
  car: CarPhysicsState;
  camera: CameraState;
  particles: ParticlePool;
  popups: FloatingPopup[];
  nextPopupId: number;
  discoveredInRun: Set<string>;
  runFinalized: boolean;
  timeSec: number;
  lastRegionIdx: number;
}

export default function App() {
  const [save, setSave] = useState<SaveData>(() => {
    const loaded = loadSaveData();
    gameAudio.setMuted(loaded.muted);
    gameAudio.setMusicVolume(loaded.settings.musicVolume);
    gameAudio.setVehicleVolume(loaded.settings.vehicleVolume);
    gameAudio.setCarSoundMode(loaded.settings.carSoundMode);
    return loaded;
  });

  const [phase, setPhase] = useState<GamePhase>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return 'playing';
    }
    return 'title';
  });

  const [garageOpen, setGarageOpen] = useState(false);
  const [garageTab, setGarageTab] = useState<GarageTab>('toolbox');
  const [mapsModalOpen, setMapsModalOpen] = useState(false);
  const [callout, setCallout] = useState<StuntCallout | null>(null);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);

  const initialLevel = save.globalLevel || 1;
  const initialTargetM = getLevelTargetM(save.selectedStage, initialLevel);

  const [hud, setHud] = useState<HudSnapshot>({
    level: initialLevel,
    targetDistanceM: initialTargetM,
    distanceM: 0,
    bestDistanceM: save.bestDistances[save.selectedStage],
    coinsRun: 0,
    totalCoins: save.coins,
    fuel: 100,
    maxFuel: 100,
    rpm: 0.12,
    speedKmh: 0,
    secretsFound: save.discoveredSecrets[save.selectedStage].length,
    totalSecrets: 4,
    gasPressed: false,
    brakePressed: false,
    regionLabel: `${STAGE_CONFIGS[save.selectedStage].country} · ${STAGE_CONFIGS[save.selectedStage].subRegions[0]}`,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const saveRef = useRef<SaveData>(save);
  saveRef.current = save;

  const phaseRef = useRef<GamePhase>(phase);
  phaseRef.current = phase;

  const activeDialog = garageOpen || mapsModalOpen;
  const activeDialogRef = useRef<boolean>(activeDialog);
  activeDialogRef.current = activeDialog;

  const [viewport, setViewport] = useState<{ w: number; h: number }>(() =>
    typeof window !== 'undefined'
      ? {
          w: Math.max(1, window.innerWidth),
          h: Math.max(1, window.innerHeight),
        }
      : { w: 1280, h: 720 }
  );

  useEffect(() => {
    const syncViewport = () => {
      const nextW = Math.max(1, window.innerWidth);
      const nextH = Math.max(1, window.innerHeight);
      setViewport((prev) => (prev.w === nextW && prev.h === nextH ? prev : { w: nextW, h: nextH }));
    };
    syncViewport();
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
    };
  }, []);

  const isPortraitViewport = viewport.h > viewport.w;

  const keysHeldRef = useRef<Set<string>>(new Set());
  const touchInputRef = useRef<InputState>({ gas: false, brake: false });
  const prevInputRef = useRef<InputState>({ gas: false, brake: false });
  const calloutTimerRef = useRef<number | null>(null);

  const buildSimForSave = useCallback((s: SaveData, targetPhase: GamePhase): SimRuntime => {
    const levelNum = s.globalLevel || 1;
    const targetM = getLevelTargetM(s.selectedStage, levelNum);
    const maxDist = Math.max(2200, targetM + 400);
    const world = buildWorldStage(s.selectedStage, maxDist, levelNum);
    const spec = VEHICLE_SPECS[s.selectedVehicle];
    const stats = computeVehicleStats(s.selectedVehicle, s.upgrades[s.selectedVehicle]);
    const car = createInitialCarState(world, spec, stats, 80);

    return {
      phase: targetPhase,
      world,
      car,
      camera: { x: car.x + 120, y: car.y - 30, zoom: 1 },
      particles: new ParticlePool(),
      popups: [],
      nextPopupId: 1,
      discoveredInRun: new Set(s.discoveredSecrets[s.selectedStage]),
      runFinalized: false,
      timeSec: 0,
      lastRegionIdx: 0,
    };
  }, []);

  const simRef = useRef<SimRuntime | null>(null);
  if (!simRef.current) {
    simRef.current = buildSimForSave(save, phase);
  }

  useEffect(() => {
    document.body.dataset.state = phase === 'level_complete' ? 'gameover' : phase;
  }, [phase]);

  useEffect(() => {
    persistSaveData(save);
  }, [save]);

  const showTransientCallout = useCallback(
    (title: string, subtitle: string, coins: number, color: string) => {
      const id = Date.now() + Math.random();
      setCallout({ id, title, subtitle, coins, color, timer: 2.2 });
      if (calloutTimerRef.current) {
        window.clearTimeout(calloutTimerRef.current);
      }
      calloutTimerRef.current = window.setTimeout(() => {
        setCallout(null);
      }, 2200);
    },
    []
  );

  const getCombinedInput = useCallback((): InputState => {
    const keys = keysHeldRef.current;
    const gas =
      touchInputRef.current.gas ||
      keys.has('ArrowRight') ||
      keys.has('KeyD');
    const brake =
      touchInputRef.current.brake ||
      keys.has('ArrowLeft') ||
      keys.has('KeyA');
    return { gas, brake };
  }, []);

  const startRunWithSave = useCallback(
    (s: SaveData) => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      keysHeldRef.current.clear();
      touchInputRef.current = { gas: false, brake: false };
      setGarageOpen(false);
      setMapsModalOpen(false);
      setRunSummary(null);
      setCallout(null);

      const nextSim = buildSimForSave(s, 'playing');
      simRef.current = nextSim;
      setPhase('playing');
      document.body.dataset.state = 'playing';

      const lvl = s.globalLevel || 1;
      const targetM = getLevelTargetM(s.selectedStage, lvl);

      setHud({
        level: lvl,
        targetDistanceM: targetM,
        distanceM: 0,
        bestDistanceM: s.bestDistances[s.selectedStage],
        coinsRun: 0,
        totalCoins: s.coins,
        fuel: nextSim.car.fuel,
        maxFuel: nextSim.car.maxFuel,
        rpm: nextSim.car.rpm,
        speedKmh: 0,
        secretsFound: s.discoveredSecrets[s.selectedStage].length,
        totalSecrets: nextSim.world.secretAreas.length,
        gasPressed: false,
        brakePressed: false,
        regionLabel: `${STAGE_CONFIGS[s.selectedStage].country} · ${STAGE_CONFIGS[s.selectedStage].subRegions[0]}`,
      });

      prevInputRef.current = { gas: false, brake: false };
      gameAudio.startEngineLoop(s.selectedVehicle);
      gameAudio.playStartCue();
      gameAudio.startMusic('drive');

      // Request landscape orientation on mobile devices when starting a run
      try {
        const orient = screen.orientation as ScreenOrientation & {
          lock?: (type: string) => Promise<void>;
        };
        if (window.innerWidth < 920 && orient?.lock) {
          orient.lock('landscape').catch(() => {});
        }
      } catch {
        // Ignore browser orientation lock restrictions
      }
    },
    [buildSimForSave]
  );

  const startRun = useCallback(() => {
    startRunWithSave(saveRef.current);
  }, [startRunWithSave]);

  const pauseGame = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    keysHeldRef.current.clear();
    touchInputRef.current = { gas: false, brake: false };
    gameAudio.silenceEngine();
    gameAudio.startMusic('menu');
    setPhase('paused');
    if (simRef.current) simRef.current.phase = 'paused';
  }, []);

  const resumeGame = useCallback(() => {
    if (phaseRef.current !== 'paused') return;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    keysHeldRef.current.clear();
    touchInputRef.current = { gas: false, brake: false };
    prevInputRef.current = { gas: false, brake: false };
    setGarageOpen(false);
    setMapsModalOpen(false);
    setPhase('playing');
    if (simRef.current) simRef.current.phase = 'playing';
    gameAudio.startEngineLoop(saveRef.current.selectedVehicle);
    gameAudio.startMusic('drive');
  }, []);

  const goToTitle = useCallback(() => {
    keysHeldRef.current.clear();
    touchInputRef.current = { gas: false, brake: false };
    gameAudio.silenceEngine();
    gameAudio.startMusic('menu');
    setGarageOpen(false);
    setMapsModalOpen(false);
    setRunSummary(null);
    setCallout(null);
    const nextSim = buildSimForSave(saveRef.current, 'title');
    simRef.current = nextSim;
    setPhase('title');
    document.body.dataset.state = 'title';
  }, [buildSimForSave]);

  const toggleMute = useCallback(() => {
    setSave((prev) => {
      const nextMuted = !prev.muted;
      gameAudio.setMuted(nextMuted);
      return { ...prev, muted: nextMuted };
    });
  }, []);

  // Keyboard Listeners + Focus Hygiene
  useEffect(() => {
    const clearInputs = () => {
      keysHeldRef.current.clear();
      touchInputRef.current = { gas: false, brake: false };
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowRight' || e.code === 'ArrowLeft' || e.code === 'Space') {
        if (!activeDialogRef.current) {
          e.preventDefault();
        }
      }

      if (e.code === 'KeyM') {
        toggleMute();
        return;
      }

      if (activeDialogRef.current) {
        if (e.code === 'Escape') {
          setMapsModalOpen((prevMaps) => {
            if (prevMaps) return false;
            setGarageOpen(false);
            return false;
          });
        }
        return;
      }

      if (phaseRef.current === 'title') {
        if (e.code === 'Enter' || e.code === 'Space') {
          startRun();
        }
        return;
      }

      if (phaseRef.current === 'gameover' || phaseRef.current === 'level_complete') {
        if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyR') {
          startRun();
        }
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (phaseRef.current === 'playing') pauseGame();
        else if (phaseRef.current === 'paused') resumeGame();
        return;
      }

      if (e.code === 'KeyR') {
        startRun();
        return;
      }

      keysHeldRef.current.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysHeldRef.current.delete(e.code);
    };

    const onVisibility = () => {
      if (document.hidden) clearInputs();
    };

    const unlockAudio = () => {
      if (phaseRef.current === 'playing') {
        gameAudio.startMusic('drive');
      } else if (phaseRef.current === 'gameover') {
        gameAudio.startMusic('dead');
      } else if (phaseRef.current === 'level_complete') {
        gameAudio.startMusic('win');
      } else {
        gameAudio.startMusic('menu');
      }
    };

    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('touchstart', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('touchstart', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearInputs);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [pauseGame, resumeGame, startRun, toggleMute]);

  // Main Smooth Fixed-60Hz Canvas Simulation & Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    let cachedViewW = Math.max(1, container.clientWidth || window.innerWidth);
    let cachedViewH = Math.max(1, container.clientHeight || window.innerHeight);
    let cachedDpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      cachedViewW = Math.max(1, container.clientWidth || window.innerWidth);
      cachedViewH = Math.max(1, container.clientHeight || window.innerHeight);
      cachedDpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.floor(cachedViewW * cachedDpr));
      canvas.height = Math.max(1, Math.floor(cachedViewH * cachedDpr));
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(container);
    window.addEventListener('resize', resize);

    let rafId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let physicsAccum = 0;
    const FIXED_STEP = 1 / 60;
    let hudSyncAccum = 0;

    let lastStatsVehicle: VehicleId | null = null;
    let lastUpgradesRef: SaveData['upgrades'] | null = null;
    let lastAirControl: AirSensitivity = saveRef.current.settings.airControl;
    const computeAdjustedStats = (s: SaveData) => {
      const base = computeVehicleStats(s.selectedVehicle, s.upgrades[s.selectedVehicle]);
      return {
        ...base,
        airTorque: base.airTorque * AIR_TILT_SCALE[s.settings.airControl],
      };
    };
    let cachedStats = computeAdjustedStats(saveRef.current);

    const scheduleNext = () => {
      if (disposed) return;
      rafId = requestAnimationFrame(frame);
    };

    const frame = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;

      if (activeDialogRef.current) {
        scheduleNext();
        return;
      }

      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      const sim = simRef.current;
      if (!sim) {
        scheduleNext();
        return;
      }

      const currentSave = saveRef.current;
      const spec = VEHICLE_SPECS[currentSave.selectedVehicle];
      const driverSpec = DRIVER_SPECS[currentSave.selectedDriver];
      if (
        lastStatsVehicle !== currentSave.selectedVehicle ||
        lastUpgradesRef !== currentSave.upgrades ||
        lastAirControl !== currentSave.settings.airControl
      ) {
        lastStatsVehicle = currentSave.selectedVehicle;
        lastUpgradesRef = currentSave.upgrades;
        lastAirControl = currentSave.settings.airControl;
        cachedStats = computeAdjustedStats(currentSave);
      }
      const stats = cachedStats;
      const stage = STAGE_CONFIGS[currentSave.selectedStage];
      const currentLevel = currentSave.globalLevel || 1;
      const targetDistanceM = getLevelTargetM(currentSave.selectedStage, currentLevel);
      const currentPhase = phaseRef.current;

      sim.timeSec += dt;

      let activeInput: InputState = { gas: false, brake: false };
      if (currentPhase === 'title') {
        activeInput = { gas: true, brake: false };
      } else if (currentPhase === 'playing') {
        activeInput = getCombinedInput();
      }

      if (currentPhase === 'title' || currentPhase === 'playing') {
        physicsAccum = Math.min(physicsAccum + dt, FIXED_STEP * 3.5);
        let stepped = false;

        while (physicsAccum >= FIXED_STEP) {
          physicsAccum -= FIXED_STEP;
          stepped = true;

          if (currentPhase === 'title') {
            const ev = stepCarPhysics(
              sim.car,
              sim.world,
              stage,
              spec,
              stats,
              activeInput,
              FIXED_STEP,
              undefined,
              undefined,
              true
            );
            sim.car.fuel = sim.car.maxFuel;
            sim.car.invulnerableTimer = 1.0;
            if (!sim.car.alive || sim.car.x > 1600 || ev.died) {
              sim.car = createInitialCarState(sim.world, spec, stats, 80);
            }
            if (Math.random() < 0.3 && sim.car.rearWheel.onGround) {
              sim.particles.spawn(
                sim.car.rearWheel.worldX - 10,
                sim.car.rearWheel.worldY + spec.wheelRadius - 2,
                -40 - Math.random() * 50,
                -18 - Math.random() * 35,
                3 + Math.random() * 4,
                0.45,
                stage.particleColor,
                'dust'
              );
            }
          } else {
            const ev = stepCarPhysics(
              sim.car,
              sim.world,
              stage,
              spec,
              stats,
              activeInput,
              FIXED_STEP,
              sim.discoveredInRun,
              targetDistanceM
            );

            const onGround = sim.car.frontWheel.onGround || sim.car.rearWheel.onGround;
            const speedRatio = Math.hypot(sim.car.vx, sim.car.vy) / Math.max(1, stats.topSpeed);
            const prevInp = prevInputRef.current;

            if (sim.car.alive && sim.car.fuel > 0.01) {
              if (activeInput.gas && !prevInp.gas) {
                gameAudio.playThrottleStart(spec.id, speedRatio);
              } else if (!activeInput.gas && prevInp.gas) {
                gameAudio.playExhaustPop(spec.id, speedRatio);
              }
              if (activeInput.brake && !prevInp.brake && onGround && speedRatio > 0.1) {
                gameAudio.playBrakeEngage(speedRatio);
              }
            }
            prevInputRef.current = { gas: activeInput.gas, brake: activeInput.brake };

            if (ev.tookOffSpeed > 75 && sim.car.alive) {
              gameAudio.playJump(ev.tookOffSpeed, spec.id);
            }

            if (sim.car.alive && sim.car.fuel > 0 && sim.car.fuel / sim.car.maxFuel < 0.25) {
              gameAudio.playLowFuelTick(now);
            }

            for (const c of ev.collectedCoins) {
              gameAudio.playCoin(c.value);
              sim.popups.push({
                id: sim.nextPopupId++,
                x: c.x,
                y: c.y - 12,
                vy: -48,
                text: `+${c.value}`,
                color: c.value >= 100 ? '#38BDF8' : '#FACC15',
                life: 0.85,
                maxLife: 0.85,
              });
              for (let k = 0; k < 4; k++) {
                sim.particles.spawn(
                  c.x,
                  c.y,
                  (Math.random() - 0.5) * 140,
                  -40 - Math.random() * 90,
                  3,
                  0.4,
                  '#FACC15',
                  'coin'
                );
              }
            }

            for (const f of ev.collectedFuel) {
              gameAudio.playFuel();
              sim.popups.push({
                id: sim.nextPopupId++,
                x: f.x,
                y: f.y - 16,
                vy: -44,
                text: 'FUEL 100%',
                color: '#4ADE80',
                life: 1.05,
                maxLife: 1.05,
              });
            }

            for (const br of ev.brokenCrates) {
              gameAudio.playCrateSmash();
              sim.popups.push({
                id: sim.nextPopupId++,
                x: br.x,
                y: br.y - 16,
                vy: -50,
                text: `+${br.bonusCoins}`,
                color: '#F59E0B',
                life: 0.9,
                maxLife: 0.9,
              });
              for (let k = 0; k < 10; k++) {
                sim.particles.spawn(
                  br.x,
                  br.y,
                  (Math.random() - 0.5) * 220,
                  -70 - Math.random() * 140,
                  5 + Math.random() * 4,
                  0.6,
                  '#9A6338',
                  'wood'
                );
              }
            }

            for (const sec of ev.discoveredSecrets) {
              gameAudio.playStunt(true);
              showTransientCallout(
                `SECRET: ${sec.name.toUpperCase()}`,
                `+${sec.bonusCoins} BONUS COINS`,
                sec.bonusCoins,
                '#38BDF8'
              );
            }

            for (const st of ev.stunts) {
              gameAudio.playStunt(false);
              showTransientCallout(st.title, st.subtitle, st.coins, st.color);
            }

            const nextRegionIdx = Math.floor(Math.max(0, sim.car.maxDistanceM) / 380);
            if (nextRegionIdx > sim.lastRegionIdx && sim.car.alive) {
              sim.lastRegionIdx = nextRegionIdx;
              const subName = stage.subRegions[nextRegionIdx % 3];
              showTransientCallout(
                `REGION: ${subName.toUpperCase()}`,
                `${stage.country} · ${stage.biome}`,
                0,
                '#38BDF8'
              );
            }

            if (ev.wheelImpactSpeed > 155) {
              gameAudio.playLanding(ev.wheelImpactSpeed, ev.impactAirTime, spec.id);
              const impactBurst = Math.min(8, Math.floor(ev.wheelImpactSpeed / 72));
              for (let k = 0; k < impactBurst; k++) {
                sim.particles.spawn(
                  sim.car.rearWheel.worldX + (Math.random() - 0.5) * 60,
                  sim.car.rearWheel.worldY + spec.wheelRadius,
                  (Math.random() - 0.5) * 160,
                  -30 - Math.random() * 75,
                  4 + Math.random() * 4,
                  0.48,
                  stage.particleColor,
                  'dust'
                );
              }
            }

            if (ev.died) {
              gameAudio.playCrash();
              gameAudio.silenceEngine();
              gameAudio.startMusic('dead');
              for (let k = 0; k < 16; k++) {
                sim.particles.spawn(
                  sim.car.headX,
                  sim.car.headY,
                  (Math.random() - 0.5) * 240,
                  -60 - Math.random() * 160,
                  3 + Math.random() * 4,
                  0.62,
                  ev.died === 'head_impact' ? '#EF4444' : '#94A3B8',
                  'spark'
                );
              }
            }

            if (ev.levelCompleted && !sim.runFinalized) {
              sim.runFinalized = true;
              gameAudio.playStunt(true);
              gameAudio.silenceEngine();
              gameAudio.startMusic('win');
              keysHeldRef.current.clear();
              touchInputRef.current = { gas: false, brake: false };

              const bonus = getLevelBonusCoins(currentLevel);
              const prevBest = currentSave.bestDistances[currentSave.selectedStage];
              const newBest = Math.max(prevBest, sim.car.maxDistanceM);
              const secretsList = Array.from(sim.discoveredInRun);

              const summary: RunSummary = {
                level: currentLevel,
                targetDistanceM,
                levelBonusCoins: bonus,
                distanceM: sim.car.maxDistanceM,
                bestDistanceM: newBest,
                isNewRecord: sim.car.maxDistanceM > prevBest && sim.car.maxDistanceM > 0,
                coinsEarned: sim.car.coinsRun,
                secretsFound: secretsList,
                flipsCount: sim.car.flipsCount,
                deathReason: null,
              };

              setSave((prev) => {
                const nextLevel = (prev.globalLevel || 1) + 1;
                const syncedLevels = { ...prev.stageLevels };
                for (const key of Object.keys(syncedLevels) as StageId[]) {
                  syncedLevels[key] = nextLevel;
                }
                return {
                  ...prev,
                  coins: prev.coins + sim.car.coinsRun + bonus,
                  globalLevel: nextLevel,
                  stageLevels: syncedLevels,
                  bestDistances: {
                    ...prev.bestDistances,
                    [prev.selectedStage]: Math.max(
                      prev.bestDistances[prev.selectedStage],
                      sim.car.maxDistanceM
                    ),
                  },
                  discoveredSecrets: {
                    ...prev.discoveredSecrets,
                    [prev.selectedStage]: Array.from(
                      new Set([...prev.discoveredSecrets[prev.selectedStage], ...secretsList])
                    ),
                  },
                };
              });

              setRunSummary(summary);
              setPhase('level_complete');
              document.body.dataset.state = 'gameover';
            }

            if (sim.car.alive && sim.car.fuel > 0) {
              if (activeInput.gas && sim.car.rearWheel.onGround && Math.random() < 0.55) {
                sim.particles.spawn(
                  sim.car.rearWheel.worldX - 10,
                  sim.car.rearWheel.worldY + spec.wheelRadius - 2,
                  -sim.car.vx * 0.25 - 40 - Math.random() * 60,
                  -20 - Math.random() * 45,
                  3 + Math.random() * 4,
                  0.4,
                  stage.particleColor,
                  'dust'
                );
              }
              if (activeInput.gas && Math.random() < 0.28) {
                const cos = Math.cos(sim.car.angle);
                const sin = Math.sin(sim.car.angle);
                sim.particles.spawn(
                  sim.car.x - cos * (spec.chassisLength * 0.52),
                  sim.car.y - sin * (spec.chassisLength * 0.52),
                  -cos * 55 + (Math.random() - 0.5) * 20,
                  -sin * 55 - 12,
                  4,
                  0.5,
                  'rgba(226, 232, 240, 0.45)',
                  'smoke'
                );
              }
            }
          }
        }

        if (!stepped && currentPhase === 'playing') {
          // Ensure continuous audio stays crisp even on high-refresh displays
          const onGround = sim.car.frontWheel.onGround || sim.car.rearWheel.onGround;
          const speedRatio = Math.hypot(sim.car.vx, sim.car.vy) / Math.max(1, stats.topSpeed);
          gameAudio.updateEngine({
            vehicleId: spec.id,
            rpm: sim.car.rpm,
            speedRatio,
            active: sim.car.alive && sim.car.fuel > 0.01,
            throttle: activeInput.gas,
            braking: activeInput.brake,
            onGround,
          });
        } else if (currentPhase === 'playing') {
          const onGround = sim.car.frontWheel.onGround || sim.car.rearWheel.onGround;
          const speedRatio = Math.hypot(sim.car.vx, sim.car.vy) / Math.max(1, stats.topSpeed);
          gameAudio.updateEngine({
            vehicleId: spec.id,
            rpm: sim.car.rpm,
            speedRatio,
            active: sim.car.alive && sim.car.fuel > 0.01,
            throttle: activeInput.gas,
            braking: activeInput.brake,
            onGround,
          });
        }

        sim.particles.update(dt);

        if (currentPhase === 'playing') {
          for (let i = sim.popups.length - 1; i >= 0; i--) {
            const pop = sim.popups[i];
            pop.y += pop.vy * dt;
            pop.life -= dt;
            if (pop.life <= 0) sim.popups.splice(i, 1);
          }

          if (!sim.car.alive && sim.car.deathTimer >= 0.55 && !sim.runFinalized) {
            sim.runFinalized = true;
            const prevBest = currentSave.bestDistances[currentSave.selectedStage];
            const newBest = Math.max(prevBest, sim.car.maxDistanceM);
            const secretsList = Array.from(sim.discoveredInRun);

            const summary: RunSummary = {
              level: currentLevel,
              targetDistanceM,
              levelBonusCoins: 0,
              distanceM: sim.car.maxDistanceM,
              bestDistanceM: newBest,
              isNewRecord: sim.car.maxDistanceM > prevBest && sim.car.maxDistanceM > 0,
              coinsEarned: sim.car.coinsRun,
              secretsFound: secretsList,
              flipsCount: sim.car.flipsCount,
              deathReason: sim.car.deathReason,
            };

            setSave((prev) => ({
              ...prev,
              coins: prev.coins + sim.car.coinsRun,
              bestDistances: {
                ...prev.bestDistances,
                [prev.selectedStage]: Math.max(
                  prev.bestDistances[prev.selectedStage],
                  sim.car.maxDistanceM
                ),
              },
              discoveredSecrets: {
                ...prev.discoveredSecrets,
                [prev.selectedStage]: Array.from(
                  new Set([...prev.discoveredSecrets[prev.selectedStage], ...secretsList])
                ),
              },
            }));

            setRunSummary(summary);
            setPhase('gameover');
            document.body.dataset.state = 'gameover';
          }

          hudSyncAccum += dt;
          if (hudSyncAccum >= 0.1) {
            hudSyncAccum = 0;
            const nextFuel = Math.round(sim.car.fuel * 2) / 2;
            const nextRpm = Math.round(sim.car.rpm * 40) / 40;
            const activeRegionName =
              stage.subRegions[Math.floor(Math.max(0, sim.car.distanceM) / 380) % 3];
            const nextRegionLabel = `${stage.country} · ${activeRegionName}`;
            setHud((prev) => {
              if (
                prev.level === currentLevel &&
                prev.targetDistanceM === targetDistanceM &&
                prev.distanceM === sim.car.maxDistanceM &&
                prev.coinsRun === sim.car.coinsRun &&
                prev.fuel === nextFuel &&
                prev.maxFuel === sim.car.maxFuel &&
                prev.rpm === nextRpm &&
                prev.speedKmh === sim.car.speedKmh &&
                prev.secretsFound === sim.discoveredInRun.size &&
                prev.gasPressed === activeInput.gas &&
                prev.brakePressed === activeInput.brake &&
                prev.regionLabel === nextRegionLabel
              ) {
                return prev;
              }
              return {
                level: currentLevel,
                targetDistanceM,
                distanceM: sim.car.maxDistanceM,
                bestDistanceM: Math.max(
                  currentSave.bestDistances[currentSave.selectedStage],
                  sim.car.maxDistanceM
                ),
                coinsRun: sim.car.coinsRun,
                totalCoins: currentSave.coins + sim.car.coinsRun,
                fuel: nextFuel,
                maxFuel: sim.car.maxFuel,
                rpm: nextRpm,
                speedKmh: sim.car.speedKmh,
                secretsFound: sim.discoveredInRun.size,
                totalSecrets: sim.world.secretAreas.length,
                gasPressed: activeInput.gas,
                brakePressed: activeInput.brake,
                regionLabel: nextRegionLabel,
              };
            });
          }
        }
      }

      const viewW = cachedViewW;
      const viewH = cachedViewH;
      const baseScale = Math.max(
        0.55,
        Math.min(1.06, viewW / 1180, viewH / 590)
      );
      const speedZoomOut = Math.min(0.13, Math.abs(sim.car.vx) / 3600);
      const targetZoom = Math.max(0.5, baseScale - speedZoomOut);

      const maxLook = Math.min(200, viewW * 0.24);
      const minLook = -Math.min(60, viewW * 0.08);
      const lookAheadX = Math.max(
        minLook,
        Math.min(maxLook, sim.car.vx * 0.28 + viewW * 0.08)
      );
      const targetCamX = sim.car.x + lookAheadX;
      const targetCamY = sim.car.y - 34 + Math.max(-55, Math.min(55, sim.car.vy * 0.08));

      const camLerpX = 1 - Math.exp(-7.2 * dt);
      const camLerpY = 1 - Math.exp(-5.6 * dt);
      const zoomLerp = 1 - Math.exp(-4.0 * dt);
      sim.camera.x += (targetCamX - sim.camera.x) * camLerpX;
      sim.camera.y += (targetCamY - sim.camera.y) * camLerpY;
      sim.camera.zoom += (targetZoom - sim.camera.zoom) * zoomLerp;

      ctx.save();
      ctx.scale(cachedDpr, cachedDpr);
      renderGameScene(
        ctx,
        viewW,
        viewH,
        sim.world,
        stage,
        sim.car,
        spec,
        driverSpec,
        currentSave.styles[currentSave.selectedVehicle],
        activeInput,
        sim.camera,
        sim.particles,
        sim.popups,
        sim.timeSec,
        currentPhase === 'title',
        currentLevel,
        targetDistanceM,
        currentSave.settings.cameraShake
      );
      ctx.restore();
      scheduleNext();
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('resize', resize);
      gameAudio.silenceEngine();
      gameAudio.stopMusic();
    };
  }, [getCombinedInput, showTransientCallout]);

  const handleSelectStage = (stageId: StageId) => {
    setSave((prev) => {
      if (prev.unlockedStages.includes(stageId)) {
        const updated = { ...prev, selectedStage: stageId };
        if (phaseRef.current === 'title') {
          simRef.current = buildSimForSave(updated, 'title');
        }
        return updated;
      }
      const cost = STAGE_CONFIGS[stageId].unlockCost;
      if (prev.coins < cost) return prev;
      const updated: SaveData = {
        ...prev,
        coins: prev.coins - cost,
        selectedStage: stageId,
        unlockedStages: [...prev.unlockedStages, stageId],
      };
      if (phaseRef.current === 'title') {
        simRef.current = buildSimForSave(updated, 'title');
      }
      return updated;
    });
  };

  const handleSelectOrUnlockVehicle = (id: VehicleId) => {
    setSave((prev) => {
      if (prev.unlockedVehicles.includes(id)) {
        const updated = { ...prev, selectedVehicle: id };
        if (phaseRef.current === 'title') {
          simRef.current = buildSimForSave(updated, 'title');
        }
        return updated;
      }
      const cost = VEHICLE_SPECS[id].unlockCost;
      if (prev.coins < cost) return prev;
      const updated: SaveData = {
        ...prev,
        coins: prev.coins - cost,
        selectedVehicle: id,
        unlockedVehicles: [...prev.unlockedVehicles, id],
      };
      if (phaseRef.current === 'title') {
        simRef.current = buildSimForSave(updated, 'title');
      }
      return updated;
    });
  };

  const handleSelectOrUnlockDriver = (id: DriverId) => {
    setSave((prev) => {
      if (prev.unlockedDrivers.includes(id)) {
        const updated = { ...prev, selectedDriver: id };
        if (phaseRef.current === 'title') {
          simRef.current = buildSimForSave(updated, 'title');
        }
        return updated;
      }
      const cost = DRIVER_SPECS[id].unlockCost;
      if (prev.coins < cost) return prev;
      const updated: SaveData = {
        ...prev,
        coins: prev.coins - cost,
        selectedDriver: id,
        unlockedDrivers: [...prev.unlockedDrivers, id],
      };
      if (phaseRef.current === 'title') {
        simRef.current = buildSimForSave(updated, 'title');
      }
      return updated;
    });
  };

  const handleUpgrade = (key: UpgradeKey) => {
    setSave((prev) => {
      const vId = prev.selectedVehicle;
      const currentLv = prev.upgrades[vId][key];
      if (currentLv >= MAX_UPGRADE_LEVEL) return prev;
      const cost = getUpgradeCost(key, currentLv);
      if (prev.coins < cost) return prev;

      return {
        ...prev,
        coins: prev.coins - cost,
        upgrades: {
          ...prev.upgrades,
          [vId]: {
            ...prev.upgrades[vId],
            [key]: currentLv + 1,
          },
        },
      };
    });
  };

  const handleUpdateStyle = (patch: Partial<VehicleCustomStyle>) => {
    setSave((prev) => {
      const vId = prev.selectedVehicle;
      return {
        ...prev,
        styles: {
          ...prev.styles,
          [vId]: {
            ...prev.styles[vId],
            ...patch,
          },
        },
      };
    });
  };

  const handleUpdateSettings = (patch: Partial<DrivingSettings>) => {
    setSave((prev) => {
      const nextSettings: DrivingSettings = {
        ...prev.settings,
        ...patch,
      };
      if (patch.musicVolume !== undefined) {
        gameAudio.setMusicVolume(nextSettings.musicVolume);
      }
      if (patch.vehicleVolume !== undefined) {
        gameAudio.setVehicleVolume(nextSettings.vehicleVolume);
      }
      if (patch.carSoundMode !== undefined) {
        gameAudio.setCarSoundMode(nextSettings.carSoundMode);
      }
      return {
        ...prev,
        settings: nextSettings,
      };
    });
  };

  const openGarage = useCallback((tab: GarageTab) => {
    setGarageTab(tab);
    setGarageOpen(true);
    setMapsModalOpen(false);
  }, []);

  const openMapStore = useCallback(() => {
    setMapsModalOpen(true);
  }, []);

  return (
    <main
      className={`@container overflow-hidden bg-stone-950 ${
        isPortraitViewport ? 'fixed' : 'relative w-full h-[100dvh]'
      }`}
      data-orientation="horizontal"
      style={
        isPortraitViewport
          ? {
              top: '50%',
              left: '50%',
              width: `${viewport.h}px`,
              height: `${viewport.w}px`,
              transform: 'translate(-50%, -50%) rotate(90deg)',
              transformOrigin: 'center center',
            }
          : undefined
      }
    >
      <div ref={containerRef} className="absolute inset-0 w-full h-full">
        <canvas
          ref={canvasRef}
          data-testid="game-canvas"
          className="block w-full h-full"
        />
      </div>

      {phase === 'title' && !activeDialog && (
        <TitleScreen
          save={save}
          onStart={startRun}
          onOpenGarage={openGarage}
          onOpenMapStore={openMapStore}
          onSelectStage={handleSelectStage}
        />
      )}

      {(phase === 'playing' || phase === 'paused') && !garageOpen && (
        <GameHUD
          hud={hud}
          muted={save.muted}
          swapPedals={save.settings.swapPedals}
          callout={callout}
          onToggleMute={toggleMute}
          onPause={pauseGame}
          onRestart={startRun}
          onGasChange={(active) => {
            touchInputRef.current.gas = active;
          }}
          onBrakeChange={(active) => {
            touchInputRef.current.brake = active;
          }}
        />
      )}

      {phase === 'paused' && !activeDialog && (
        <PauseModal
          onResume={resumeGame}
          onRestart={startRun}
          onOpenGarage={openGarage}
          onOpenMapStore={openMapStore}
          onTitle={goToTitle}
        />
      )}

      {phase === 'level_complete' && runSummary && !activeDialog && (
        <LevelCompleteModal
          summary={runSummary}
          onNextLevel={startRun}
          onOpenGarage={openGarage}
          onOpenMapStore={openMapStore}
          onTitle={goToTitle}
        />
      )}

      {phase === 'gameover' && runSummary && !activeDialog && (
        <GameOverModal
          summary={runSummary}
          onTryAgain={startRun}
          onOpenGarage={openGarage}
          onOpenMapStore={openMapStore}
          onTitle={goToTitle}
        />
      )}

      {garageOpen && (
        <GarageWorkshop
          save={save}
          initialTab={garageTab}
          onClose={() => setGarageOpen(false)}
          onUpgrade={handleUpgrade}
          onUpdateStyle={handleUpdateStyle}
          onSelectOrUnlockVehicle={handleSelectOrUnlockVehicle}
          onSelectOrUnlockDriver={handleSelectOrUnlockDriver}
          onUpdateSettings={handleUpdateSettings}
          onToggleMute={toggleMute}
          onOpenMapStore={openMapStore}
          onDriveNow={startRun}
        />
      )}

      {mapsModalOpen && (
        <MapStoreModal
          save={save}
          onClose={() => setMapsModalOpen(false)}
          onSelectOrUnlockStage={handleSelectStage}
          onDriveNow={startRun}
        />
      )}
    </main>
  );
}
