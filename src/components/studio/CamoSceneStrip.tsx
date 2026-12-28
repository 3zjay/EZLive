'use client';

import React from 'react';
import { Plus, Grid, Maximize2, Zap } from 'lucide-react';
import { Scene } from '@/types/broadcast';

function getShortSceneLabel(name: string, id: string): string {
  if (name.includes('Stadium') || name.includes('Scripps') || id.includes('scripps')) return 'Stadium Pill';
  if (name.includes('Scorebug 2') || id.includes('nba2')) return 'Scorebug 2';
  if (name.includes('Lower Third')) return 'Lower Third';
  if (name.includes('Classic')) return 'Classic NBA';
  if (name.includes('NBC')) return 'NBC Pro';
  if (name.includes('Court') || name.includes('Camera')) return 'Court Only';
  if (name.includes('—')) return name.split('—')[1].trim().replace(/Overlay/gi, '').trim();
  return name;
}

function getSceneVariant(name: string, id: string): 'scripps' | 'nba2' | 'fullscreen' | 'nbc' | 'classic' | 'court' | 'custom' {
  const hay = `${name} ${id}`.toLowerCase();
  if (hay.includes('scripps') || hay.includes('stadium') || hay.includes('pill')) return 'scripps';
  if (hay.includes('nba2') || hay.includes('scorebug 2') || hay.includes('nbaoverlay2')) return 'nba2';
  if (hay.includes('fullscreen') || hay.includes('lower third')) return 'fullscreen';
  if (hay.includes('nbc')) return 'nbc';
  if (hay.includes('classic') || hay.includes('nbaoverlay')) return 'classic';
  if (hay.includes('court') || hay.includes('camera')) return 'court';
  return 'custom';
}

const ScenePreviewGlyph: React.FC<{ variant: ReturnType<typeof getSceneVariant>; count: number }> = ({
  variant,
  count,
}) => {
  return (
    <div className="absolute inset-0 bg-gradient-to-b from-[#1f1c19] to-[#110f0e] overflow-hidden">
      {/* Subtle basketball court key / center arc hairline */}
      <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-white/[0.06]" />
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full border border-white/[0.07]" />

      {/* Overlay silhouette */}
      {variant === 'scripps' && (
        <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 w-[78%] h-3 rounded-full bg-black/80 border border-white/20 flex items-center overflow-hidden">
          <div className="h-full w-[38%] bg-gradient-to-r from-[#b91c1c] to-[#7f1d1d]" />
          <div className="h-full w-[24%] bg-white/90 rounded-full flex items-center justify-center">
            <span className="w-1.5 h-1.5 rounded-full bg-[#e8430a]" />
          </div>
          <div className="h-full w-[38%] bg-gradient-to-l from-[#1d4ed8] to-[#1e3a8a]" />
        </div>
      )}

      {variant === 'nba2' && (
        <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 flex items-center gap-0.5">
          <span className="w-5 h-2.5 rounded-sm bg-[#b91c1c]" />
          <span className="w-5 h-2.5 rounded-sm bg-[#1d4ed8]" />
          <span className="w-4 h-2.5 rounded-sm bg-black/85 border border-white/20" />
        </div>
      )}

      {variant === 'fullscreen' && (
        <div className="absolute bottom-0 inset-x-0 h-3 bg-gradient-to-r from-[#1e293b] via-[#0f172a] to-[#1e293b] border-t border-[#e8430a]/60 flex items-center justify-center gap-1">
          <span className="w-3 h-1 rounded-full bg-[#b91c1c]" />
          <span className="w-4 h-1 rounded-full bg-white/60" />
          <span className="w-3 h-1 rounded-full bg-[#2563eb]" />
        </div>
      )}

      {variant === 'nbc' && (
        <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 w-[72%] h-2.5 rounded-sm bg-black/85 border-t border-amber-400/80 flex items-center justify-between px-1">
          <span className="w-4 h-1 rounded-full bg-white/70" />
          <span className="w-2 h-1 rounded-full bg-amber-400" />
          <span className="w-4 h-1 rounded-full bg-white/70" />
        </div>
      )}

      {variant === 'classic' && (
        <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 w-[82%] h-2.5 rounded-sm bg-black/85 border border-white/20 flex items-center gap-0.5 px-0.5">
          <span className="flex-1 h-1.5 rounded-[1px] bg-[#dc2626]/90" />
          <span className="w-3 h-1.5 rounded-[1px] bg-white/80" />
          <span className="flex-1 h-1.5 rounded-[1px] bg-[#2563eb]/90" />
        </div>
      )}

      {variant === 'court' && (
        <>
          <div className="absolute top-1.5 left-1.5 w-2 h-2 border-t border-l border-white/30" />
          <div className="absolute top-1.5 right-1.5 w-2 h-2 border-t border-r border-white/30" />
          <div className="absolute bottom-1.5 left-1.5 w-2 h-2 border-b border-l border-white/30" />
          <div className="absolute bottom-1.5 right-1.5 w-2 h-2 border-b border-r border-white/30" />
        </>
      )}

      {variant === 'custom' && (
        <div className="absolute bottom-1.5 right-1.5 px-1 py-0.2 rounded bg-black/70 border border-white/15 text-[8px] font-mono text-slate-300">
          {count}L
        </div>
      )}
    </div>
  );
};

interface CamoSceneStripProps {
  scenes: Scene[];
  activeSceneId: string;
  onSelectScene: (id: string) => void;
  onAddScene?: (name: string) => void;
  compact?: boolean;
  showGrid?: boolean;
  onToggleGrid?: () => void;
  onToggleFullscreen?: () => void;
  onTriggerInstantReplay?: () => void;
}

export const CamoSceneStrip: React.FC<CamoSceneStripProps> = ({
  scenes,
  activeSceneId,
  onSelectScene,
  onAddScene,
  compact = false,
  showGrid = false,
  onToggleGrid,
  onToggleFullscreen,
  onTriggerInstantReplay,
}) => {
  return (
    <div className={`w-full shrink-0 bg-[#0d0b0a] flex items-center justify-between gap-2 select-none ${compact ? 'px-2 py-1.5' : 'px-3 py-2'}`}>
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar min-w-0 flex-1">
        {!compact && (
          <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500 shrink-0 pr-1">
            Scenes
          </span>
        )}

        {scenes.map((sc) => {
          const isActive = sc.id === activeSceneId;
          const label = getShortSceneLabel(sc.name, sc.id);
          const variant = getSceneVariant(sc.name, sc.id);

          return (
            <button
              key={sc.id}
              type="button"
              onClick={() => onSelectScene(sc.id)}
              className={`group shrink-0 flex flex-col items-center gap-1 transition active:scale-95 ${
                compact ? 'w-[86px]' : 'w-[108px]'
              }`}
            >
              <div
                className={`relative w-full aspect-video rounded-lg overflow-hidden transition ${
                  isActive
                    ? 'ring-2 ring-[#e8430a] shadow-[0_0_0_3px_rgba(232,67,10,0.18)]'
                    : 'ring-1 ring-white/10 group-hover:ring-white/25'
                }`}
              >
                <ScenePreviewGlyph variant={variant} count={sc.sources.length} />
                {isActive && (
                  <span className="absolute top-1 left-1 w-2 h-2 rounded-full bg-[#e8430a] ring-2 ring-black/60" />
                )}
              </div>
              <span
                className={`text-[10px] font-semibold truncate max-w-full leading-none ${
                  isActive ? 'text-white' : 'text-slate-400 group-hover:text-slate-200'
                }`}
              >
                {label}
              </span>
            </button>
          );
        })}

        {onAddScene && !compact && (
          <button
            type="button"
            onClick={() => onAddScene(`Scene ${scenes.length + 1}`)}
            className="shrink-0 w-[68px] flex flex-col items-center gap-1 text-slate-400 hover:text-white transition"
            title="Create New Scene"
          >
            <div className="w-full aspect-video rounded-lg border border-dashed border-white/20 hover:border-[#e8430a]/60 bg-[#171514]/60 flex items-center justify-center">
              <Plus size={16} />
            </div>
            <span className="text-[10px] font-medium leading-none">New</span>
          </button>
        )}
      </div>

      {/* Subtle right utility controls (Wide/Fold only) */}
      {!compact && (onToggleGrid || onToggleFullscreen || onTriggerInstantReplay) && (
        <div className="hidden sm:flex items-center gap-1.5 shrink-0 pl-2 border-l border-white/10">
          {onTriggerInstantReplay && (
            <button
              type="button"
              onClick={onTriggerInstantReplay}
              className="w-8 h-8 rounded-lg bg-[#171514] hover:bg-[#221f1d] border border-white/10 text-amber-300 flex items-center justify-center transition"
              title="10s Instant Replay"
            >
              <Zap size={14} />
            </button>
          )}
          {onToggleGrid && (
            <button
              type="button"
              onClick={onToggleGrid}
              className={`w-8 h-8 rounded-lg border flex items-center justify-center transition ${
                showGrid
                  ? 'bg-[#e8430a]/20 border-[#e8430a] text-[#ff6b1a]'
                  : 'bg-[#171514] hover:bg-[#221f1d] border-white/10 text-slate-400 hover:text-white'
              }`}
              title="Toggle Alignment Grid"
            >
              <Grid size={14} />
            </button>
          )}
          {onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              className="w-8 h-8 rounded-lg bg-[#171514] hover:bg-[#221f1d] border border-white/10 text-slate-400 hover:text-white flex items-center justify-center transition"
              title="Toggle Fullscreen"
            >
              <Maximize2 size={14} />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
