'use client';

import React from 'react';
import Link from 'next/link';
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
import { StudioPanelTab } from '@/components/studio/CourtGlassControls';
import {
  ScenePreviewGlyph,
  getShortSceneLabel,
  getSceneVariant,
} from '@/components/studio/CourtInspector';

function formatRecDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

interface CourtSidebarHeaderProps {
  activeTab: StudioPanelTab;
  onSelectTab: (tab: Exclude<StudioPanelTab, 'scenes'>) => void;
  onCollapse: () => void;
}

const SIDEBAR_TABS: { id: Exclude<StudioPanelTab, 'scenes'>; shortLabel: string; label: string; icon: React.ReactNode }[] = [
  { id: 'camera', shortLabel: 'CAM', label: 'Camera Controls', icon: <Video size={17} strokeWidth={2} /> },
  { id: 'audio', shortLabel: 'AUDIO', label: 'Audio Console', icon: <Mic size={17} strokeWidth={2} /> },
  { id: 'layers', shortLabel: 'DECK', label: 'Layers & Scoreboard', icon: <Layers size={17} strokeWidth={2} /> },
  { id: 'adjust', shortLabel: 'BRAND', label: 'Brand & Overlays', icon: <SlidersHorizontal size={17} strokeWidth={2} /> },
];

export const CourtSidebarHeader: React.FC<CourtSidebarHeaderProps> = ({
  activeTab,
  onSelectTab,
  onCollapse,
}) => {
  return (
    <div
      className="shrink-0 bg-[#120e0b] border-b border-[#2a1e15] flex items-end px-1.5 select-none"
      style={{
        height: 'calc(3.75rem + env(safe-area-inset-top))',
        paddingTop: 'env(safe-area-inset-top)',
      }}
    >
      <div className="w-full h-[60px] flex items-center gap-1">
        <button
          type="button"
          onClick={onCollapse}
          className="w-10 h-11 rounded-xl text-[#d6cbbd]/80 hover:text-white hover:bg-[#1f1712] flex items-center justify-center shrink-0 touch-manipulation transition cursor-pointer"
          title="Collapse sidebar"
          aria-label="Collapse sidebar"
        >
          <PanelLeft size={18} strokeWidth={1.9} />
        </button>

        <div className="flex-1 grid grid-cols-4 gap-1">
          {SIDEBAR_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`h-11 rounded-xl flex flex-col items-center justify-center gap-0.5 touch-manipulation transition cursor-pointer border ${
                  isActive
                    ? 'bg-[#e8430a]/18 text-[#ff6b1a] border-[#e8430a]/45'
                    : 'bg-transparent border-transparent text-[#d6cbbd]/75 hover:text-white hover:bg-[#1b1511]'
                }`}
                title={tab.label}
                aria-label={tab.label}
              >
                {tab.icon}
                <span className="text-[9px] font-black uppercase tracking-wider leading-none">
                  {tab.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface CourtTopToolbarProps {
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

export const CourtTopToolbar: React.FC<CourtTopToolbarProps> = ({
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
      className="shrink-0 bg-[#080605] border-b border-[#241a13] flex items-end select-none z-30"
      style={{
        minHeight: 'calc(3.75rem + env(safe-area-inset-top))',
        paddingTop: 'env(safe-area-inset-top)',
      }}
    >
      <div className="w-full h-[60px] flex items-center justify-between gap-1 sm:gap-2 px-2 sm:px-3.5">
        {/* Left brand & broadcast quick triggers */}
        <div className="flex items-center gap-1 shrink-0">
          {!isSidebarOpen && (
            <button
              type="button"
              onClick={onExpandSidebar}
              className="w-9 h-9 rounded-xl bg-[#1b1511] border border-[#2d2119] text-[#f2ede8] hover:border-[#ff6b1a]/50 flex items-center justify-center touch-manipulation transition cursor-pointer"
              title="Show sidebar"
              aria-label="Show sidebar"
            >
              <PanelLeft size={17} strokeWidth={1.9} />
            </button>
          )}
          <Link
            href="/"
            className="w-9 h-9 rounded-xl bg-[#1b1511] border border-[#2d2119] hover:border-[#ff6b1a]/50 flex items-center justify-center shrink-0 touch-manipulation transition"
            title="Hoop Culture Home"
            aria-label="Hoop Culture Home"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/hoop-culture-logo2.png" alt="Hoop Culture" className="w-6 h-6 object-contain" />
          </Link>
          <button
            type="button"
            onClick={onOpenScoreboard}
            className={`h-9 px-2 md:px-2.5 rounded-xl flex items-center justify-center gap-1.5 text-[11px] font-black uppercase tracking-wider border touch-manipulation transition cursor-pointer ${
              isScoreboardActive
                ? 'bg-[#e8430a]/22 border-[#e8430a]/60 text-[#fbbf24]'
                : 'bg-[#1b1511] border-[#2d2119] text-[#f2ede8] hover:border-[#ff6b1a]/45'
            }`}
            title="Open Live Scoreboard"
            aria-label="Open Live Scoreboard"
          >
            <Monitor size={16} strokeWidth={1.95} />
            <span className="hidden md:inline">Score</span>
          </button>
          <button
            type="button"
            onClick={onTriggerInstantReplay}
            className="w-9 h-9 rounded-xl bg-[#1b1511] border border-[#2d2119] hover:border-[#fbbf24]/50 text-[#fbbf24] flex items-center justify-center touch-manipulation transition cursor-pointer"
            title="10s Slow-Mo Instant Replay"
            aria-label="Trigger instant replay"
          >
            <Zap size={16} strokeWidth={2} />
          </button>
        </div>

        {/* Center broadcast deck REC & GO LIVE pills */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleRecording}
            className={`relative h-9 px-2.5 sm:px-3.5 rounded-full text-[11px] sm:text-[12px] font-black uppercase tracking-wider flex items-center gap-1.5 border touch-manipulation transition active:scale-95 cursor-pointer ${
              recordingState.isRecording
                ? 'bg-rose-600 border-rose-300/70 text-white shadow-[0_0_20px_rgba(225,29,72,0.5)]'
                : 'bg-[#1b1511] hover:bg-[#241b15] border-[#3a2818] text-[#f2ede8]'
            }`}
            title={recordingState.isRecording ? 'Stop Recording' : 'Record Local MP4'}
          >
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                recordingState.isRecording
                  ? 'bg-white animate-pulse'
                  : 'bg-rose-500 ring-2 ring-rose-400/35'
              }`}
            />
            <span className="font-mono">
              {recordingState.isRecording
                ? formatRecDuration(recordingState.durationSeconds)
                : 'REC'}
            </span>
            {!recordingState.isRecording && recordingState.recordedBytes > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#080605]" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleStreaming}
            className={`h-9 px-2.5 sm:px-3.5 rounded-full text-[11px] sm:text-[12px] font-black uppercase tracking-wider flex items-center gap-1.5 border touch-manipulation transition active:scale-95 cursor-pointer ${
              isStreaming
                ? 'bg-[#e8430a] border-[#fbbf24]/70 text-white shadow-[0_0_24px_rgba(232,67,10,0.6)] animate-pulse'
                : 'bg-gradient-to-r from-[#e8430a]/25 to-[#ff6b1a]/25 hover:from-[#e8430a]/40 hover:to-[#ff6b1a]/40 border-[#ff6b1a]/70 text-[#ff9352]'
            }`}
            title={isStreaming ? 'End Live Broadcast' : 'Go Live'}
          >
            <Radio size={14} strokeWidth={2.2} />
            <span className="whitespace-nowrap">
              {isStreaming
                ? relayStats && parseFloat(relayStats.mbSent) > 0
                  ? `${relayStats.mbSent}M`
                  : 'ON AIR'
                : 'GO LIVE'}
            </span>
          </button>
        </div>

        {/* Right readout & studio controls */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onCycleResolution}
            className="h-9 px-1.5 sm:px-2 rounded-xl bg-[#1b1511] hover:bg-[#241b15] border border-[#2d2119] flex flex-col items-center justify-center leading-none touch-manipulation transition cursor-pointer"
            title="Tap to cycle resolution & frame rate"
          >
            <span className="text-[10px] sm:text-[11px] font-bold text-[#f2ede8] tracking-tight">{resTop}</span>
            <span className="text-[8.5px] font-semibold text-[#fbbf24] mt-0.5">{resBot}</span>
          </button>

          <button
            type="button"
            onClick={onOpenPlatforms}
            className="relative w-9 h-9 rounded-xl bg-[#1b1511] hover:bg-[#241b15] border border-[#2d2119] text-[#f2ede8] flex items-center justify-center touch-manipulation transition cursor-pointer"
            title="Connected Platforms & Scoreboard Sync"
            aria-label="Platforms and sync"
          >
            <Send size={16} strokeWidth={1.9} />
            <span
              className={`absolute top-1 right-1 w-2 h-2 rounded-full ring-2 ring-[#080605] ${
                isStreaming
                  ? 'bg-rose-500 animate-pulse'
                  : isScoreboardConnected
                    ? 'bg-emerald-400'
                    : 'bg-[#fbbf24]'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={onTogglePopover}
            className={`w-9 h-9 rounded-xl border flex items-center justify-center touch-manipulation transition cursor-pointer ${
              isPopoverOpen
                ? 'bg-[#e8430a]/22 border-[#e8430a]/60 text-[#fbbf24]'
                : 'bg-[#1b1511] hover:bg-[#241b15] border-[#2d2119] text-[#f2ede8]'
            }`}
            title="Studio Menu & Settings"
            aria-label="Open Studio Menu"
          >
            <Settings size={17} strokeWidth={1.9} />
          </button>
        </div>
      </div>
    </div>
  );
};

interface CourtScenesDrawerProps {
  scenes: Scene[];
  activeSceneId: string;
  isOpen: boolean;
  onToggleOpen: () => void;
  onSelectScene: (id: string) => void;
  onAddScene: (name: string) => void;
}

export const CourtScenesDrawer: React.FC<CourtScenesDrawerProps> = ({
  scenes,
  activeSceneId,
  isOpen,
  onToggleOpen,
  onSelectScene,
  onAddScene,
}) => {
  const activeScene = scenes.find((s) => s.id === activeSceneId) || scenes[0];
  const activeLabel = activeScene ? getShortSceneLabel(activeScene.name, activeScene.id) : 'Scene';

  return (
    <div
      className="shrink-0 w-full flex flex-col bg-[#120e0b] border-t border-[#2a1e15] select-none z-20 transition-[height] duration-200 ease-out"
      style={{
        height: isOpen
          ? 'calc(clamp(215px, 40dvh, 330px) + env(safe-area-inset-bottom))'
          : 'calc(3rem + env(safe-area-inset-bottom))',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      {/* Header Bar */}
      <div className="shrink-0 h-12 bg-[#16100c] flex items-center justify-between px-3 sm:px-4">
        <button
          type="button"
          onClick={() => {
            onAddScene(`Scene ${scenes.length + 1}`);
            if (!isOpen) onToggleOpen();
          }}
          className="h-8 px-2.5 rounded-lg bg-[#e8430a]/15 hover:bg-[#e8430a]/25 border border-[#ff6b1a]/40 text-[#ff6b1a] text-[11px] font-bold flex items-center gap-1 touch-manipulation transition cursor-pointer"
          title="Add new scene"
          aria-label="Add new scene"
        >
          <Plus size={14} strokeWidth={2.2} />
          <span>New</span>
        </button>

        <button
          type="button"
          onClick={onToggleOpen}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg hover:bg-[#241b15] touch-manipulation transition cursor-pointer"
        >
          <span className="text-[11px] font-black uppercase tracking-[0.14em] text-[#f2ede8]">
            Court Scenes
          </span>
          <span className="px-2 py-0.5 rounded-md bg-[#241b15] border border-[#3a2818] text-[10px] font-bold text-[#fbbf24] max-w-[130px] truncate">
            {activeLabel}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleOpen}
          className="w-9 h-9 rounded-xl bg-[#1b1511] hover:bg-[#241b15] border border-[#2d2119] text-[#f2ede8] flex items-center justify-center touch-manipulation transition cursor-pointer"
          title={isOpen ? 'Collapse scenes' : 'Expand scenes'}
          aria-label={isOpen ? 'Collapse scenes' : 'Expand scenes'}
        >
          {isOpen ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
        </button>
      </div>

      {/* Expanded Visual Scene Cards Grid */}
      {isOpen && (
        <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-3.5">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5">
            {scenes.map((sc) => {
              const isActive = sc.id === activeSceneId;
              const label = getShortSceneLabel(sc.name, sc.id);
              const variant = getSceneVariant(sc.name, sc.id);
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => onSelectScene(sc.id)}
                  className="text-center group space-y-1.5 touch-manipulation active:scale-[0.98] transition cursor-pointer"
                >
                  <div
                    className={`relative w-full aspect-video rounded-xl overflow-hidden bg-[#080605] transition ${
                      isActive
                        ? 'ring-2 ring-[#e8430a] shadow-[0_0_0_3px_rgba(232,67,10,0.22)]'
                        : 'ring-1 ring-[#3a2818] group-hover:ring-[#ff6b1a]/60'
                    }`}
                  >
                    <ScenePreviewGlyph variant={variant} count={sc.sources.length} />
                    {isActive && (
                      <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-[#e8430a] text-white text-[8.5px] font-black uppercase tracking-wider shadow">
                        ON AIR
                      </span>
                    )}
                    {isActive && (
                      <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-[#fbbf24] text-[#080605] flex items-center justify-center shadow-md">
                        <Check size={12} strokeWidth={3} />
                      </span>
                    )}
                  </div>
                  <div
                    className={`text-[12px] font-bold truncate px-1 ${
                      isActive ? 'text-[#fbbf24]' : 'text-[#d6cbbd]/80'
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
