import React from 'react';
import {
  ArrowRight,
  CarFront,
  Flag,
  Home,
  Map,
  Play,
  RotateCcw,
  Skull,
  SlidersHorizontal,
  Trophy,
  Wrench,
} from 'lucide-react';
import type { RunSummary } from '../game/types';
import type { GarageTab } from './GarageModal';

interface DialogHandlers {
  onOpenGarage: (tab: GarageTab) => void;
  onOpenMapStore: () => void;
  onTitle: () => void;
}

const StoreLauncherRow: React.FC<{
  onOpenGarage: (tab: GarageTab) => void;
  onOpenMapStore: () => void;
}> = ({ onOpenGarage, onOpenMapStore }) => (
  <div className="grid grid-cols-4 gap-1.5">
    <button
      type="button"
      onClick={() => onOpenGarage('toolbox')}
      className="min-h-[40px] px-1.5 rounded-xl border border-stone-700 hover:border-amber-400 bg-stone-800 text-stone-100 font-semibold text-xs flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
    >
      <Wrench className="w-3.5 h-3.5 text-amber-400 shrink-0" />
      <span>Garage</span>
    </button>
    <button
      type="button"
      onClick={() => onOpenGarage('cars')}
      className="min-h-[40px] px-1.5 rounded-xl border border-stone-700 hover:border-amber-400 bg-stone-800 text-stone-100 font-semibold text-xs flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
    >
      <CarFront className="w-3.5 h-3.5 text-amber-400 shrink-0" />
      <span>Buy Cars</span>
    </button>
    <button
      type="button"
      onClick={onOpenMapStore}
      className="min-h-[40px] px-1.5 rounded-xl border border-stone-700 hover:border-amber-400 bg-stone-800 text-stone-100 font-semibold text-xs flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
    >
      <Map className="w-3.5 h-3.5 text-amber-400 shrink-0" />
      <span>Maps</span>
    </button>
    <button
      type="button"
      onClick={() => onOpenGarage('settings')}
      className="min-h-[40px] px-1.5 rounded-xl border border-stone-700 hover:border-amber-400 bg-stone-800 text-stone-100 font-semibold text-xs flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
    >
      <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400 shrink-0" />
      <span>Settings</span>
    </button>
  </div>
);

interface PauseModalProps extends DialogHandlers {
  onResume: () => void;
  onRestart: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onRestart,
  onOpenGarage,
  onOpenMapStore,
  onTitle,
}) => {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-2 @5xl:p-4 bg-black/70"
      role="dialog"
      aria-modal="true"
      aria-label="Game Paused"
    >
      <div className="w-full max-w-md max-h-[94%] overflow-y-auto rounded-2xl border border-stone-700 bg-stone-900 p-3.5 @5xl:p-6 text-stone-100 shadow-2xl">
        <h2 className="font-display text-2xl @5xl:text-3xl font-extrabold tracking-wide text-center text-stone-50">
          PAUSED
        </h2>
        <p className="text-xs text-stone-400 text-center mt-0.5">
          Press P or Escape to resume driving
        </p>

        <div className="mt-3.5 flex flex-col gap-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onResume}
              className="min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-display text-xl font-extrabold tracking-wide flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>RESUME</span>
            </button>

            <button
              type="button"
              onClick={onRestart}
              className="min-h-[44px] rounded-xl border border-stone-700 hover:border-amber-400 bg-stone-800 text-stone-100 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Restart</span>
            </button>
          </div>

          <StoreLauncherRow
            onOpenGarage={onOpenGarage}
            onOpenMapStore={onOpenMapStore}
          />

          <button
            type="button"
            onClick={onTitle}
            className="min-h-[40px] w-full rounded-xl border border-stone-800 hover:border-stone-600 bg-stone-950 text-stone-300 font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Main Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface LevelCompleteModalProps extends DialogHandlers {
  summary: RunSummary;
  onNextLevel: () => void;
}

export const LevelCompleteModal: React.FC<LevelCompleteModalProps> = ({
  summary,
  onNextLevel,
  onOpenGarage,
  onOpenMapStore,
  onTitle,
}) => {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-2 @5xl:p-4 bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-label="Level Complete"
    >
      <div className="w-full max-w-md max-h-[94%] overflow-y-auto rounded-2xl border border-amber-500/70 bg-stone-900 p-3 @5xl:p-5 text-stone-100 shadow-2xl">
        <div className="flex items-center justify-center gap-2 text-emerald-400 mb-0.5">
          <Flag className="w-4 h-4" />
          <span className="text-[11px] font-bold uppercase tracking-widest">
            Level {summary.level} Cleared · {summary.targetDistanceM}m
          </span>
        </div>

        <h2 className="font-display text-2xl @5xl:text-4xl font-extrabold tracking-wide text-center text-stone-50 leading-none">
          LEVEL COMPLETE!
        </h2>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <div className="p-2 rounded-xl border border-stone-800 bg-stone-950 text-center">
            <div className="text-[10px] uppercase tracking-wider text-stone-400">Distance</div>
            <div className="text-xl font-extrabold font-mono-num text-stone-50">
              {summary.distanceM}m
            </div>
            <div className="text-[10px] font-mono-num text-stone-500">
              Goal {summary.targetDistanceM}m
            </div>
          </div>

          <div className="p-2 rounded-xl border border-stone-800 bg-stone-950 text-center">
            <div className="text-[10px] uppercase tracking-wider text-stone-400">Coins + Bonus</div>
            <div className="text-xl font-extrabold font-mono-num text-amber-400">
              +{summary.coinsEarned + summary.levelBonusCoins}
            </div>
            <div className="text-[10px] font-mono-num text-stone-500">
              Bonus +{summary.levelBonusCoins}
            </div>
          </div>

          <div className="p-2 rounded-xl border border-stone-800 bg-stone-950 text-center">
            <div className="text-[10px] uppercase tracking-wider text-stone-400">Secrets</div>
            <div className="text-xl font-extrabold font-mono-num text-sky-400">
              {summary.secretsFound.length}/4
            </div>
            <div className="text-[10px] font-mono-num text-stone-500">
              Flips {summary.flipsCount}
            </div>
          </div>
        </div>

        <div className="mt-2.5 @5xl:mt-3 flex flex-col gap-2">
          <button
            type="button"
            data-start="true"
            onClick={onNextLevel}
            className="min-h-[42px] @5xl:min-h-[46px] w-full rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-display text-xl @5xl:text-2xl font-extrabold tracking-wide flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>START LEVEL {summary.level + 1}</span>
            <ArrowRight className="w-5 h-5" />
          </button>

          <StoreLauncherRow
            onOpenGarage={onOpenGarage}
            onOpenMapStore={onOpenMapStore}
          />

          <button
            type="button"
            onClick={onTitle}
            className="min-h-[38px] w-full rounded-xl border border-stone-800 hover:border-stone-600 bg-stone-950 text-stone-300 font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Main Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface GameOverModalProps extends DialogHandlers {
  summary: RunSummary;
  onTryAgain: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  summary,
  onTryAgain,
  onOpenGarage,
  onOpenMapStore,
  onTitle,
}) => {
  const isOutOfFuel = summary.deathReason === 'out_of_fuel';

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-2 @5xl:p-4 bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-label="Game Over"
    >
      <div className="w-full max-w-md max-h-[94%] overflow-y-auto rounded-2xl border border-stone-700 bg-stone-900 p-3 @5xl:p-5 text-stone-100 shadow-2xl">
        <div className="flex items-center justify-center gap-2 text-red-400 mb-0.5">
          <Skull className="w-5 h-5" />
          <span className="text-[11px] font-bold uppercase tracking-widest">
            {isOutOfFuel ? 'Out of Fuel' : 'Driver Down · Head Impact'}
          </span>
        </div>

        <h2 className="font-display text-2xl @5xl:text-4xl font-extrabold tracking-wide text-center text-stone-50 leading-none">
          GAME OVER
        </h2>

        {summary.isNewRecord && (
          <div className="mt-1.5 flex items-center justify-center gap-1.5 text-amber-400 text-xs font-bold uppercase tracking-wider">
            <Trophy className="w-4 h-4" />
            <span>New Stage Record!</span>
          </div>
        )}

        <div className="mt-3 grid grid-cols-3 gap-2">
          <div className="p-2 rounded-xl border border-stone-800 bg-stone-950 text-center">
            <div className="text-[10px] uppercase tracking-wider text-stone-400">
              Level {summary.level}
            </div>
            <div
              className="text-xl font-extrabold font-mono-num text-stone-50"
              data-testid="gameover-distance"
            >
              {summary.distanceM}m
            </div>
            <div className="text-[10px] font-mono-num text-stone-500">
              Goal {summary.targetDistanceM}m
            </div>
          </div>

          <div className="p-2 rounded-xl border border-stone-800 bg-stone-950 text-center">
            <div className="text-[10px] uppercase tracking-wider text-stone-400">Coins</div>
            <div className="text-xl font-extrabold font-mono-num text-amber-400">
              +{summary.coinsEarned}
            </div>
            <div className="text-[10px] font-mono-num text-stone-500">
              Flips {summary.flipsCount}
            </div>
          </div>

          <div className="p-2 rounded-xl border border-stone-800 bg-stone-950 text-center">
            <div className="text-[10px] uppercase tracking-wider text-stone-400">Secrets</div>
            <div className="text-xl font-extrabold font-mono-num text-sky-400">
              {summary.secretsFound.length}/4
            </div>
            <div className="text-[10px] font-mono-num text-stone-500">
              Best {summary.bestDistanceM}m
            </div>
          </div>
        </div>

        <div className="mt-2.5 @5xl:mt-3 flex flex-col gap-2">
          <button
            type="button"
            data-start="true"
            onClick={onTryAgain}
            className="min-h-[42px] @5xl:min-h-[46px] w-full rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-display text-xl @5xl:text-2xl font-extrabold tracking-wide flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-5 h-5" />
            <span>TRY AGAIN</span>
          </button>

          <StoreLauncherRow
            onOpenGarage={onOpenGarage}
            onOpenMapStore={onOpenMapStore}
          />

          <button
            type="button"
            onClick={onTitle}
            className="min-h-[38px] w-full rounded-xl border border-stone-800 hover:border-stone-600 bg-stone-950 text-stone-300 font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Main Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
};
