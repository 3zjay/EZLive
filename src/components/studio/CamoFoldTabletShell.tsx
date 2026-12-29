'use client';

import React from 'react';
import {
  PanelLeft,
  Video,
  Mic,
  Layers,
  SlidersHorizontal,
  Monitor,
  Zap,
  Radio,
  Send,
  Settings,
  Plus,
  ChevronUp,
  ChevronDown,
  Check,
} from 'lucide-react';
import { Scene } from '@/types/broadcast';
import { RecordingState } from '@/services/recorder';
import { CamoPanelTab } from '@/components/studio/CamoGlassControls';
import {
  ScenePreviewGlyph,
  getShortSceneLabel,
  getSceneVariant,
} from '@/components/studio/CamoInspector';

function formatRecDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

interface CamoTabletSidebarHeaderProps {
  activeTab: CamoPanelTab;
  onSelectTab: (tab: Exclude<CamoPanelTab, 'scenes'>) => void;
  onCollapse: () => void;
}

const SIDEBAR_TABS: { id: Exclude<CamoPanelTab, 'scenes'>; label: string; icon: React.ReactNode }[] = [
  { id: 'camera', label: 'Camera', icon: <Video size={18} strokeWidth={1.9} /> },
  { id: 'audio', label: 'Audio', icon: <Mic size={18} strokeWidth={1.9} /> },
  { id: 'layers', label: 'Layers & Scoreboard', icon: <Layers size={18} strokeWidth={1.9} /> },
  { id: 'adjust', label: 'Brand & Overlays', icon: <SlidersHorizontal size={18} strokeWidth={1.9} /> },
];

export const CamoTabletSidebarHeader: React.FC<CamoTabletSidebarHeaderProps> = ({
  activeTab,
  onSelectTab,
  onCollapse,
}) => {
  return (
    <div
      className="shrink-0 bg-[#131218] border-b border-white/[0.06] flex items-end px-1.5 select-none"
      style={{
        height: 'calc(3.5rem + env(safe-area-inset-top))',
        paddingTop: 'env(safe-area-inset-top)',
      }}
    >
      <button
        type="button"
        onClick={onCollapse}
        className="w-11 h-14 rounded-xl text-slate-300 hover:text-white hover:bg-white/[0.06] flex items-center justify-center shrink-0 transition"
        title="Collapse sidebar"
        aria-label="Collapse sidebar"
      >
        <PanelLeft size={18} strokeWidth={1.85} />
      </button>

      <div className="flex-1 grid grid-cols-4 h-14">
        {SIDEBAR_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`relative h-full flex items-center justify-center transition ${
                isActive ? 'text-[#ff6b1a]' : 'text-slate-300/80 hover:text-white'
              }`}
              title={tab.label}
              aria-label={tab.label}
            >
              {tab.icon}
              {isActive && (
                <span className="absolute bottom-0 inset-x-3 h-[2.5px] bg-[#e8430a] rounded-full shadow-[0_0_8px_rgba(232,67,10,0.6)]" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface CamoTabletTopToolbarProps {
  isSidebarOpen: boolean;
  onExpandSidebar: () => void;
  isScoreboardActive: boolean;
  onOpenScoreboard: () => void;
  onTriggerInstantReplay: () => void;
  isStreaming: boolean;
  recordingState: RecordingState;
  relayStats?: { connected: boolean; mbSent: string; status: string };
  onToggleRecording: () => void;
  onToggleStreaming: () => void;
  resolutionPreset: '720p30' | '1080p30' | '1080p60';
  onCycleResolution: () => void;
  isScoreboardConnected: boolean;
  onOpenPlatforms: () => void;
  isPopoverOpen: boolean;
  onTogglePopover: () => void;
}

export const CamoTabletTopToolbar: React.FC<CamoTabletTopToolbarProps> = ({
  isSidebarOpen,
  onExpandSidebar,
  isScoreboardActive,
  onOpenScoreboard,
  onTriggerInstantReplay,
  isStreaming,
  recordingState,
  relayStats,
  onToggleRecording,
  onToggleStreaming,
  resolutionPreset,
  onCycleResolution,
  isScoreboardConnected,
  onOpenPlatforms,
  isPopoverOpen,
  onTogglePopover,
}) => {
  const resTop = resolutionPreset.startsWith('720') ? '720p' : '1080p';
  const resBot = resolutionPreset.endsWith('60') ? '60 FPS' : '30 FPS';

  return (
    <div
      className="shrink-0 bg-[#0b0a0e] flex items-center justify-between gap-1 sm:gap-2 px-2 sm:px-3.5 select-none z-30"
      style={{
        minHeight: 'calc(3.5rem + env(safe-area-inset-top))',
        paddingTop: 'env(safe-area-inset-top)',
      }}
    >
      {/* Left utility icons */}
      <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
        {!isSidebarOpen && (
          <button
            type="button"
            onClick={onExpandSidebar}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-slate-300 hover:text-white hover:bg-white/[0.08] flex items-center justify-center transition"
            title="Show sidebar"
            aria-label="Show sidebar"
          >
            <PanelLeft size={17} strokeWidth={1.85} />
          </button>
        )}
        <button
          type="button"
          onClick={onOpenScoreboard}
          className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center transition ${
            isScoreboardActive
              ? 'bg-[#e8430a]/20 text-[#ff6b1a]'
              : 'text-slate-300 hover:text-white hover:bg-white/[0.08]'
          }`}
          title="Open Live Scoreboard"
          aria-label="Open Live Scoreboard"
        >
          <Monitor size={17} strokeWidth={1.85} />
        </button>
        <button
          type="button"
          onClick={onTriggerInstantReplay}
          className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-amber-300/90 hover:text-amber-200 hover:bg-white/[0.08] flex items-center justify-center transition"
          title="10s Slow-Mo Instant Replay"
          aria-label="Trigger instant replay"
        >
          <Zap size={16} strokeWidth={1.9} />
        </button>
      </div>

      {/* Center Record & Stream pill buttons (Exact Fold Screenshots 1–4) */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onToggleRecording}
          className={`relative h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-full text-[12px] sm:text-[13px] font-medium flex items-center gap-1.5 sm:gap-2 transition active:scale-95 ${
            recordingState.isRecording
              ? 'bg-rose-600 text-white shadow-[0_0_20px_rgba(225,29,72,0.45)]'
              : 'bg-[#25232e] hover:bg-[#2f2c3a] text-white border border-white/[0.07]'
          }`}
          title={recordingState.isRecording ? 'Stop Recording' : 'Record Local MP4'}
        >
          <span
            className={`w-[15px] h-[15px] rounded-full border-[1.75px] flex items-center justify-center shrink-0 ${
              recordingState.isRecording ? 'border-white' : 'border-white/90'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full bg-white ${
                recordingState.isRecording ? 'animate-pulse' : ''
              }`}
            />
          </span>
          <span>
            {recordingState.isRecording
              ? formatRecDuration(recordingState.durationSeconds)
              : 'Record'}
          </span>
          {!recordingState.isRecording && recordingState.recordedBytes > 0 && (
            <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#0b0a0e]" />
          )}
        </button>

        <button
          type="button"
          onClick={onToggleStreaming}
          className={`h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-full text-[12px] sm:text-[13px] font-medium flex items-center gap-1.5 sm:gap-2 transition active:scale-95 ${
            isStreaming
              ? 'bg-[#e8430a] text-white shadow-[0_0_22px_rgba(232,67,10,0.55)] animate-pulse'
              : 'bg-[#25232e] hover:bg-[#2f2c3a] text-white border border-white/[0.07]'
          }`}
          title={isStreaming ? 'End Live Broadcast' : 'Go Live'}
        >
          <Radio size={14} strokeWidth={2} />
          <span>
            {isStreaming
              ? relayStats && parseFloat(relayStats.mbSent) > 0
                ? `${relayStats.mbSent}M`
                : 'Live'
              : 'Stream'}
          </span>
        </button>
      </div>

      {/* Right readout & menu controls */}
      <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onCycleResolution}
          className="h-8 sm:h-9 px-1.5 sm:px-2 rounded-lg bg-[#1c1b23]/80 hover:bg-[#25232e] border border-white/[0.06] flex flex-col items-center justify-center leading-none transition"
          title="Tap to cycle resolution & frame rate"
        >
          <span className="text-[10px] sm:text-[11px] font-semibold text-white tracking-tight">{resTop}</span>
          <span className="text-[8.5px] sm:text-[9px] font-medium text-slate-400 mt-0.5">{resBot}</span>
        </button>

        <button
          type="button"
          onClick={onOpenPlatforms}
          className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-slate-200 hover:text-white hover:bg-white/[0.08] flex items-center justify-center transition"
          title="Connected Platforms & Scoreboard Sync"
          aria-label="Platforms and sync"
        >
          <Send size={16} strokeWidth={1.85} />
          <span
            className={`absolute top-1 right-1 sm:top-1.5 sm:right-1.5 w-2 h-2 rounded-full ring-2 ring-[#0b0a0e] ${
              isStreaming
                ? 'bg-rose-500 animate-pulse'
                : isScoreboardConnected
                  ? 'bg-emerald-400'
                  : 'bg-amber-400'
            }`}
          />
        </button>

        <button
          type="button"
          onClick={onTogglePopover}
          className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center transition ${
            isPopoverOpen
              ? 'bg-white/[0.12] text-[#ff6b1a]'
              : 'text-slate-200 hover:text-white hover:bg-white/[0.08]'
          }`}
          title="Studio Menu & Settings"
          aria-label="Open Studio Menu"
        >
          <Settings size={17} strokeWidth={1.85} />
        </button>
      </div>
    </div>
  );
};

interface CamoCollapsibleScenesDrawerProps {
  scenes: Scene[];
  activeSceneId: string;
  isOpen: boolean;
  onToggleOpen: () => void;
  onSelectScene: (id: string) => void;
  onAddScene: (name: string) => void;
}

export const CamoCollapsibleScenesDrawer: React.FC<CamoCollapsibleScenesDrawerProps> = ({
  scenes,
  activeSceneId,
  isOpen,
  onToggleOpen,
  onSelectScene,
  onAddScene,
}) => {
  return (
    <div
      className="shrink-0 w-full flex flex-col bg-[#16141d] border-t border-white/10 select-none z-20 transition-[height] duration-200 ease-out"
      style={{
        height: isOpen
          ? 'calc(clamp(210px, 40dvh, 330px) + env(safe-area-inset-bottom))'
          : 'calc(3rem + env(safe-area-inset-bottom))',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      {/* Header Bar (+   Scenes · All ▾   ⌃) */}
      <div className="shrink-0 h-12 bg-[#1c1a24] flex items-center justify-between px-3 sm:px-4">
        <button
          type="button"
          onClick={() => {
            onAddScene(`Scene ${scenes.length + 1}`);
            if (!isOpen) onToggleOpen();
          }}
          className="w-9 h-9 rounded-xl text-slate-200 hover:text-[#ff6b1a] hover:bg-white/[0.07] flex items-center justify-center transition"
          title="Add new scene"
          aria-label="Add new scene"
        >
          <Plus size={19} strokeWidth={1.9} />
        </button>

        <button
          type="button"
          onClick={onToggleOpen}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-white/[0.05] text-[13px] font-medium text-white transition"
        >
          <span>Scenes</span>
          <span className="text-slate-500">·</span>
          <span className="text-slate-300">All</span>
          <ChevronDown
            size={14}
            className={`text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          />
        </button>

        <button
          type="button"
          onClick={onToggleOpen}
          className="w-9 h-9 rounded-xl text-slate-200 hover:text-white hover:bg-white/[0.07] flex items-center justify-center transition"
          title={isOpen ? 'Collapse scenes' : 'Expand scenes'}
          aria-label={isOpen ? 'Collapse scenes' : 'Expand scenes'}
        >
          {isOpen ? <ChevronDown size={19} /> : <ChevronUp size={19} />}
        </button>
      </div>

      {/* Expanded Visual Scene Cards Grid (Exact Fold Screenshot 5) */}
      {isOpen && (
        <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-4">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {scenes.map((sc) => {
              const isActive = sc.id === activeSceneId;
              const label = getShortSceneLabel(sc.name, sc.id);
              const variant = getSceneVariant(sc.name, sc.id);
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => onSelectScene(sc.id)}
                  className="text-center group space-y-2 active:scale-[0.98] transition"
                >
                  <div
                    className={`relative w-full aspect-video rounded-xl overflow-hidden bg-[#0b0a0e] transition ${
                      isActive
                        ? 'ring-2 ring-[#e8430a] shadow-[0_0_0_3px_rgba(232,67,10,0.2)]'
                        : 'ring-1 ring-white/10 group-hover:ring-white/30'
                    }`}
                  >
                    <ScenePreviewGlyph variant={variant} count={sc.sources.length} />
                    {isActive && (
                      <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-[#e8430a] text-white flex items-center justify-center shadow-md">
                        <Check size={12} strokeWidth={2.5} />
                      </span>
                    )}
                  </div>
                  <div
                    className={`text-[12px] font-medium truncate px-1 ${
                      isActive ? 'text-white' : 'text-slate-300'
                    }`}
                  >
                    {label}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
