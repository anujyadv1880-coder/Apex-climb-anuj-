import type { DriverId, SaveData, StageId, VehicleId } from './types';
import {
  createDefaultUpgrades,
  DRIVER_ORDER,
  DRIVER_SPECS,
  STAGE_ORDER,
  VEHICLE_ORDER,
  VEHICLE_SPECS,
} from './vehicles';

const STORAGE_KEY = 'apex_climb_save_v3';
const LEGACY_KEY = 'apex_climb_save_v2';

export function createInitialSaveData(): SaveData {
  const upgrades = {} as SaveData['upgrades'];
  const styles = {} as SaveData['styles'];
  for (const v of VEHICLE_ORDER) {
    upgrades[v] = createDefaultUpgrades();
    styles[v] = { ...VEHICLE_SPECS[v].defaultStyle };
  }

  return {
    coins: 150,
    selectedVehicle: 'jeep',
    selectedDriver: 'bill',
    selectedStage: 'countryside',
    unlockedVehicles: ['jeep'],
    unlockedDrivers: ['bill'],
    unlockedStages: ['countryside'],
    globalLevel: 1,
    stageLevels: {
      countryside: 1,
      moonnight: 1,
      glacier: 1,
      canyon: 1,
      desert: 1,
      volcano: 1,
    },
    upgrades,
    styles,
    bestDistances: {
      countryside: 0,
      moonnight: 0,
      glacier: 0,
      canyon: 0,
      desert: 0,
      volcano: 0,
    },
    discoveredSecrets: {
      countryside: [],
      moonnight: [],
      glacier: [],
      canyon: [],
      desert: [],
      volcano: [],
    },
    muted: false,
    settings: {
      musicVolume: 1.0,
      vehicleVolume: 0.18,
      carSoundMode: 'balanced',
      swapPedals: false,
      airControl: 'normal',
      cameraShake: true,
      audioMixVersion: 2,
    },
  };
}

export function loadSaveData(): SaveData {
  const defaults = createInitialSaveData();
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ||
      window.localStorage.getItem(LEGACY_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SaveData>;

    const drivers: DriverId[] = DRIVER_ORDER;
    const stages: StageId[] = STAGE_ORDER;

    const mergedUpgrades = { ...defaults.upgrades };
    const mergedStyles = { ...defaults.styles };
    for (const v of VEHICLE_ORDER) {
      if (parsed.upgrades?.[v]) {
        const rawUp = parsed.upgrades[v] as unknown as Record<string, number | undefined>;
        mergedUpgrades[v] = {
          engine: rawUp.engine ?? defaults.upgrades[v].engine,
          gearbox: rawUp.gearbox ?? rawUp.booster ?? defaults.upgrades[v].gearbox,
          suspension: rawUp.suspension ?? defaults.upgrades[v].suspension,
          brakes: rawUp.brakes ?? defaults.upgrades[v].brakes,
          tires: rawUp.tires ?? defaults.upgrades[v].tires,
          fuel: rawUp.fuel ?? defaults.upgrades[v].fuel,
        };
      }
      if (parsed.styles?.[v]) {
        mergedStyles[v] = { ...defaults.styles[v], ...parsed.styles[v] };
      }
    }

    const mergedBest = { ...defaults.bestDistances };
    const mergedSecrets = { ...defaults.discoveredSecrets };
    const mergedLevels = { ...defaults.stageLevels };
    let highestLegacyLevel = 1;
    for (const s of stages) {
      if (typeof parsed.bestDistances?.[s] === 'number') {
        mergedBest[s] = parsed.bestDistances[s];
      }
      if (Array.isArray(parsed.discoveredSecrets?.[s])) {
        mergedSecrets[s] = parsed.discoveredSecrets[s];
      }
      if (typeof parsed.stageLevels?.[s] === 'number') {
        highestLegacyLevel = Math.max(highestLegacyLevel, Math.floor(parsed.stageLevels[s]));
      }
    }

    const unifiedLevel =
      typeof parsed.globalLevel === 'number'
        ? Math.max(1, Math.floor(parsed.globalLevel))
        : highestLegacyLevel;
    for (const s of stages) {
      mergedLevels[s] = unifiedLevel;
    }

    const validDriver =
      parsed.selectedDriver && DRIVER_SPECS[parsed.selectedDriver]
        ? parsed.selectedDriver
        : defaults.selectedDriver;

    const validVehicle =
      parsed.selectedVehicle && VEHICLE_SPECS[parsed.selectedVehicle]
        ? parsed.selectedVehicle
        : defaults.selectedVehicle;

    const validUnlockedVehicles = Array.isArray(parsed.unlockedVehicles)
      ? parsed.unlockedVehicles.filter((v): v is VehicleId => Boolean(VEHICLE_SPECS[v]))
      : [];

    const validUnlockedStages = Array.isArray(parsed.unlockedStages)
      ? parsed.unlockedStages.filter((s): s is StageId => stages.includes(s))
      : [];

    const parsedSettings = parsed.settings;
    const hasMixV2 = parsedSettings?.audioMixVersion === 2;
    const airControl =
      parsedSettings?.airControl === 'smooth' ||
      parsedSettings?.airControl === 'pro' ||
      parsedSettings?.airControl === 'normal'
        ? parsedSettings.airControl
        : defaults.settings.airControl;

    return {
      coins: typeof parsed.coins === 'number' ? Math.max(0, parsed.coins) : defaults.coins,
      selectedVehicle: validVehicle,
      selectedDriver: validDriver,
      selectedStage:
        parsed.selectedStage && mergedBest[parsed.selectedStage] !== undefined
          ? parsed.selectedStage
          : defaults.selectedStage,
      unlockedVehicles:
        validUnlockedVehicles.length > 0 ? validUnlockedVehicles : defaults.unlockedVehicles,
      unlockedDrivers:
        Array.isArray(parsed.unlockedDrivers) && parsed.unlockedDrivers.length > 0
          ? parsed.unlockedDrivers.filter((d) => drivers.includes(d))
          : defaults.unlockedDrivers,
      unlockedStages:
        validUnlockedStages.length > 0 ? validUnlockedStages : defaults.unlockedStages,
      globalLevel: unifiedLevel,
      stageLevels: mergedLevels,
      upgrades: mergedUpgrades,
      styles: mergedStyles,
      bestDistances: mergedBest,
      discoveredSecrets: mergedSecrets,
      muted: Boolean(parsed.muted),
      settings: {
        musicVolume:
          hasMixV2 && typeof parsedSettings?.musicVolume === 'number'
            ? Math.max(0, Math.min(1, parsedSettings.musicVolume))
            : defaults.settings.musicVolume,
        vehicleVolume:
          hasMixV2 && typeof parsedSettings?.vehicleVolume === 'number'
            ? Math.max(0, Math.min(1, parsedSettings.vehicleVolume))
            : defaults.settings.vehicleVolume,
        carSoundMode:
          parsedSettings?.carSoundMode === 'sport' ||
          parsedSettings?.carSoundMode === 'heavy' ||
          parsedSettings?.carSoundMode === 'balanced'
            ? parsedSettings.carSoundMode
            : defaults.settings.carSoundMode,
        swapPedals:
          typeof parsedSettings?.swapPedals === 'boolean'
            ? parsedSettings.swapPedals
            : defaults.settings.swapPedals,
        airControl,
        cameraShake:
          typeof parsedSettings?.cameraShake === 'boolean'
            ? parsedSettings.cameraShake
            : defaults.settings.cameraShake,
        audioMixVersion: 2,
      },
    };
  } catch {
    return defaults;
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors cleanly
  }
}
