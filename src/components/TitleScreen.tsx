import React from 'react';
import { CarFront, Lock, Map, Play, SlidersHorizontal, Wrench } from 'lucide-react';
import type { SaveData, StageId } from '../game/types';
import {
  DRIVER_SPECS,
  getLevelTargetM,
  STAGE_CONFIGS,
  STAGE_ORDER,
  VEHICLE_SPECS,
} from '../game/vehicles';
import type { GarageTab } from './GarageModal';

interface TitleScreenProps {
  save: SaveData;
  onStart: () => void;
  onOpenGarage: (tab: GarageTab) => void;
  onOpenMapStore: () => void;
  onSelectStage: (stageId: StageId) => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  save,
  onStart,
  onOpenGarage,
  onOpenMapStore,
  onSelectStage,
}) => {
  const activeVehicle = VEHICLE_SPECS[save.selectedVehicle];
  const activeDriver = DRIVER_SPECS[save.selectedDriver];
  const currentLevel = save.globalLevel || 1;
  const targetM = getLevelTargetM(save.selectedStage, currentLevel);

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-2.5 @5xl:p-5 pointer-events-none overflow-hidden">
      {/* Top Row: Custom SVG Crest Emblem + Coin & Active Rig Summary */}
      <div className="flex items-start justify-between gap-2">
        <div className="pointer-events-auto shrink-0">
          <svg
            viewBox="0 0 420 96"
            className="w-40 @xl:w-44 @3xl:w-56 @5xl:w-72 h-auto"
            aria-label="Apex Climb"
            role="img"
          >
            <defs>
              <linearGradient id="crestMetal" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#B45309" />
              </linearGradient>
            </defs>
            <path
              d="M12 74 L38 22 L54 48 L70 16 L96 74 Z"
              fill="#1C1917"
              stroke="url(#crestMetal)"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            <path
              d="M28 74 L48 44 L62 62 L74 36 L88 74 Z"
              fill="url(#crestMetal)"
              opacity="0.9"
            />
            <circle cx="54" cy="72" r="14" fill="#18181B" stroke="#F8FAFC" strokeWidth="3" />
            <circle cx="54" cy="72" r="5" fill="#F59E0B" />
            <text
              x="114"
              y="52"
              fill="#FAFAF9"
              fontFamily="'Barlow Condensed', sans-serif"
              fontWeight="800"
              fontSize="48"
              letterSpacing="1.5"
            >
              APEX CLIMB
            </text>
            <text
              x="116"
              y="76"
              fill="#FCD34D"
              fontFamily="'Barlow Condensed', sans-serif"
              fontWeight="700"
              fontSize="17"
              letterSpacing="3.2"
            >
              OFF-ROAD HILL PHYSICS
            </text>
          </svg>
        </div>

        <div
          className="pointer-events-auto flex items-center gap-2 @5xl:gap-3 px-2.5 py-1 @5xl:px-3 @5xl:py-1.5 rounded-xl border border-stone-700/80 shadow-lg min-w-0"
          style={{ backgroundColor: 'rgba(20, 18, 16, 0.88)' }}
        >
          <div className="text-right shrink-0">
            <div className="text-[8px] @5xl:text-[9px] uppercase tracking-wider text-stone-400 font-semibold">
              Coins
            </div>
            <div className="text-sm @xl:text-base @5xl:text-xl font-bold font-mono-num text-amber-400 leading-tight">
              {save.coins.toLocaleString()}
            </div>
          </div>
          <div className="h-6 w-px bg-stone-700 shrink-0" />
          <div className="text-right min-w-0">
            <div className="text-[8px] @5xl:text-[9px] uppercase tracking-wider text-stone-400 font-semibold">
              Rig &amp; Driver
            </div>
            <div className="text-[11px] @xl:text-xs @5xl:text-sm font-semibold text-stone-100 truncate max-w-[140px] @xl:max-w-none">
              {activeVehicle.name} · {activeDriver.name}
            </div>
          </div>
        </div>
      </div>

      {/* Center-Left Focus Cluster: Map Quick-Select + Primary Start + Garage Workshop Launchers */}
      <div className="pointer-events-auto max-w-xl @3xl:max-w-2xl w-full flex flex-col gap-1.5 @5xl:gap-2 my-auto">
        <div
          className="p-2 @5xl:p-3 rounded-2xl border border-stone-700/80 shadow-2xl"
          style={{ backgroundColor: 'rgba(18, 16, 14, 0.88)' }}
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-[11px] @5xl:text-xs font-semibold uppercase tracking-wider text-stone-200 truncate">
              Level {currentLevel} · {STAGE_CONFIGS[save.selectedStage].region} · Goal {targetM}m
            </span>
            <span className="text-[11px] text-stone-400 font-mono-num shrink-0">
              Best {save.bestDistances[save.selectedStage]}m · Secrets{' '}
              {save.discoveredSecrets[save.selectedStage].length}/4
            </span>
          </div>

          <div className="grid grid-cols-2 @xl:grid-cols-3 gap-1.5">
            {STAGE_ORDER.map((stageId) => {
              const st = STAGE_CONFIGS[stageId];
              const unlocked = save.unlockedStages.includes(stageId);
              const selected = save.selectedStage === stageId;
              const bestM = save.bestDistances[stageId] || 0;
              const canAfford = save.coins >= st.unlockCost;
              const timeLabel =
                st.timeOfDay === 'night'
                  ? 'Night'
                  : st.timeOfDay === 'dusk'
                    ? 'Dusk'
                    : st.timeOfDay === 'sunset'
                      ? 'Sunset'
                      : st.timeOfDay === 'dawn'
                        ? 'Dawn'
                        : 'Day';
              return (
                <button
                  key={stageId}
                  type="button"
                  onClick={() => onSelectStage(stageId)}
                  className={`flex flex-col items-start px-2 py-1.5 rounded-xl border text-left transition-transform active:scale-[0.98] cursor-pointer ${
                    selected
                      ? 'border-amber-400 bg-amber-500/20 text-white'
                      : unlocked
                        ? 'border-stone-700 bg-stone-900/90 text-stone-200 hover:border-stone-500'
                        : canAfford
                          ? 'border-amber-600/60 bg-stone-900/90 text-stone-300 hover:border-amber-400'
                          : 'border-stone-800 bg-stone-950/80 text-stone-500'
                  }`}
                >
                  <div className="w-full flex items-center justify-between gap-1">
                    <span className="text-[11px] font-bold leading-tight truncate">
                      {st.biome}
                    </span>
                    <span className="text-[9px] uppercase font-mono-num text-stone-400 shrink-0">
                      {timeLabel}
                    </span>
                  </div>
                  <div className="w-full flex items-center justify-between gap-1 mt-0.5 text-[10px]">
                    <span className="text-stone-400 truncate">{st.country}</span>
                    <span className="font-mono-num flex items-center gap-0.5 shrink-0">
                      {unlocked ? (
                        <span className={selected ? 'text-amber-300 font-bold' : 'text-emerald-300'}>
                          {selected ? `LVL ${currentLevel}` : bestM > 0 ? `${bestM}m` : 'OPEN'}
                        </span>
                      ) : (
                        <>
                          <Lock className="w-2.5 h-2.5 text-amber-400" />
                          <span className="text-amber-300">{st.unlockCost}</span>
                        </>
                      )}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Start + Physical Garage (Tool Box, Buy Cars, Driving Settings) + Maps */}
        <div className="grid grid-cols-2 @xl:flex @xl:flex-nowrap items-stretch gap-1.5">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="col-span-2 @xl:flex-[1.55] min-w-[132px] min-h-[40px] @5xl:min-h-[48px] px-3 py-1.5 @5xl:px-3.5 @5xl:py-2 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-stone-950 font-display text-lg @5xl:text-xl font-extrabold tracking-wide flex items-center justify-center gap-1.5 shadow-xl transition-all cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 @5xl:w-5 @5xl:h-5 fill-current shrink-0" />
            <span>START LVL {currentLevel}</span>
          </button>

          <button
            type="button"
            data-testid="open-garage"
            onClick={() => onOpenGarage('toolbox')}
            aria-label="Open Mechanic Garage Tool Box"
            className="@xl:flex-1 min-h-[40px] @5xl:min-h-[48px] px-2.5 py-1.5 rounded-xl border border-stone-600 hover:border-amber-400 active:scale-[0.98] text-stone-100 font-display text-sm @5xl:text-base font-bold tracking-wide flex items-center justify-center gap-1.5 shadow-xl transition-all cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'rgba(24, 22, 20, 0.92)' }}
          >
            <Wrench className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Garage</span>
          </button>

          <button
            type="button"
            data-testid="open-buy-cars"
            onClick={() => onOpenGarage('cars')}
            aria-label="Buy New Car"
            className="@xl:flex-1 min-h-[40px] @5xl:min-h-[48px] px-2.5 py-1.5 rounded-xl border border-stone-600 hover:border-amber-400 active:scale-[0.98] text-stone-100 font-display text-sm @5xl:text-base font-bold tracking-wide flex items-center justify-center gap-1.5 shadow-xl transition-all cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'rgba(24, 22, 20, 0.92)' }}
          >
            <CarFront className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Buy Cars</span>
          </button>

          <button
            type="button"
            onClick={onOpenMapStore}
            aria-label="Open Map Store"
            className="@xl:flex-[0.85] min-h-[40px] @5xl:min-h-[48px] px-2.5 py-1.5 rounded-xl border border-stone-600 hover:border-amber-400 active:scale-[0.98] text-stone-100 font-display text-sm @5xl:text-base font-bold tracking-wide flex items-center justify-center gap-1.5 shadow-xl transition-all cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'rgba(24, 22, 20, 0.92)' }}
          >
            <Map className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Maps</span>
          </button>

          <button
            type="button"
            data-testid="open-settings"
            onClick={() => onOpenGarage('settings')}
            aria-label="Open Driving Settings"
            className="@xl:flex-[0.95] min-h-[40px] @5xl:min-h-[48px] px-2.5 py-1.5 rounded-xl border border-stone-600 hover:border-amber-400 active:scale-[0.98] text-stone-100 font-display text-sm @5xl:text-base font-bold tracking-wide flex items-center justify-center gap-1.5 shadow-xl transition-all cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'rgba(24, 22, 20, 0.92)' }}
          >
            <SlidersHorizontal className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Settings</span>
          </button>
        </div>
      </div>

      {/* Bottom Safe Margin: Flat Borderless Control Hint */}
      <div className="text-left">
        <p className="text-[11px] @5xl:text-sm font-medium text-stone-200 truncate">
          A / D or Touch Pedals: Brake &amp; Gas · Space: Start · P: Pause · R: Restart
        </p>
      </div>
    </div>
  );
};
