'use client';

import React from 'react';
import Link from 'next/link';
import {
  Video,
  Mic,
  Layers,
  Palette,
  Tv,
  Zap,
  Radio,
  Settings,
  Plus,
  PanelRight,
  ArrowLeftRight,
} from 'lucide-react';
import { Scene } from '@/types/broadcast';
import { RecordingState } from '@/services/recorder';
import { StudioPanelTab } from '@/components/studio/CourtGlassControls';
import { getShortSceneLabel } from '@/components/studio/CourtInspector';

function formatRecDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

function getCourtShortCode(court: string): string {
  const m = court.match(/Court\s*(\d)/i);
  return m ? `C${m[1]}` : 'C1';
}

/* ════ 1. FULL-WIDTH ARENA BROADCAST HEADER ════ */
interface CourtBroadcastHeaderProps {
  assignedCourt: string;
  isScoreboardConnected: boolean;
  isStreaming: boolean;
  recordingState: RecordingState;
  relayStats?: { connected: boolean; mbSent: string; status: string };
  resolutionPreset: '720p30' | '1080p30' | '1080p60';
  onCycleResolution: () => void;
  onToggleRecording: () => void;
  onToggleStreaming: () => void;
  showConsoleToggle?: boolean;
  isConsoleOpen?: boolean;
  onToggleConsole?: () => void;
  isPopoverOpen: boolean;
  onTogglePopover: () => void;
}

export const CourtBroadcastHeader: React.FC<CourtBroadcastHeaderProps> = ({
  assignedCourt,
  isScoreboardConnected,
  isStreaming,
  recordingState,
  relayStats,
  resolutionPreset,
  onCycleResolution,
  onToggleRecording,
  onToggleStreaming,
  showConsoleToggle = false,
  isConsoleOpen = true,
  onToggleConsole,
  isPopoverOpen,
  onTogglePopover,
}) => {
  const resLabel =
    resolutionPreset === '720p30'
      ? '720p • 30'
      : resolutionPreset === '1080p60'
        ? '1080p • 60'
        : '1080p • 30';

  const courtCode = getCourtShortCode(assignedCourt);

  return (
    <header
      className="shrink-0 w-full bg-[#0f0b08] border-t-2 border-t-[#e8430a] border-b border-b-[#e8430a]/30 select-none z-30"
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
      }}
    >
      <div className="h-[52px] px-2.5 sm:px-3.5 flex items-center justify-between gap-2">
        {/* Left: Hoop Culture Arena Lockup + Court / Sync Telemetry */}
        <div className="flex items-center gap-2 min-w-0">
          <Link
            href="/"
            className="flex items-center gap-2 shrink-0 touch-manipulation group"
            title="Hoop Culture Home"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/hoop-culture-logo2.png"
              alt="Hoop Culture"
              className="w-8 h-8 object-contain shrink-0"
            />
            <div className="hidden xs:flex sm:flex flex-col leading-none">
              <span className="font-condensed text-[15px] font-black uppercase tracking-[0.06em] text-white whitespace-nowrap">
                Hoop Culture
              </span>
              <span className="font-condensed text-[9.5px] font-extrabold uppercase tracking-[0.2em] text-[#ff6b1a] mt-0.5 whitespace-nowrap">
                Live Studio
              </span>
            </div>
          </Link>

          <div className="hidden sm:flex items-center gap-1.5 pl-2 border-l border-[#2d2119] shrink-0">
            <span className="px-1.5 py-0.5 rounded bg-[#fbbf24]/15 border border-[#fbbf24]/40 font-mono text-[10px] font-black text-[#fbbf24]">
              {courtCode}
            </span>
            <span
              className={`px-1.5 py-0.5 rounded border text-[9.5px] font-mono font-bold uppercase tracking-wider flex items-center gap-1 ${
                isScoreboardConnected
                  ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-300'
                  : 'bg-[#fbbf24]/10 border-[#fbbf24]/30 text-[#fbbf24]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isScoreboardConnected ? 'bg-emerald-400' : 'bg-[#fbbf24]'
                }`}
              />
              <span>{isScoreboardConnected ? 'Synced' : 'Local'}</span>
            </span>
          </div>
        </div>

        {/* Right: Sharp Rectangular Broadcast Tally Deck */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Resolution telemetry toggle */}
          <button
            type="button"
            onClick={onCycleResolution}
            className="hidden sm:flex h-9 px-2.5 rounded-lg bg-[#16100c] hover:bg-[#221913] border border-[#2d2119] text-[10.5px] font-mono font-bold text-[#f2ede8] items-center gap-1 touch-manipulation transition cursor-pointer"
            title="Cycle camera resolution & frame rate"
          >
            <span>{resLabel}</span>
          </button>

          {/* REC Hardware Key */}
          <button
            type="button"
            onClick={onToggleRecording}
            className={`relative h-9 px-2.5 sm:px-3 rounded-lg border font-mono text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 touch-manipulation transition active:scale-95 cursor-pointer ${
              recordingState.isRecording
                ? 'bg-rose-600 border-rose-300 text-white shadow-[0_0_16px_rgba(225,29,72,0.5)]'
                : 'bg-[#1a130e] hover:bg-[#261c15] border-[#3a2818] text-[#f2ede8]'
            }`}
            title={recordingState.isRecording ? 'Stop Recording' : 'Record Local MP4'}
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                recordingState.isRecording
                  ? 'bg-white animate-pulse'
                  : 'bg-rose-500 shadow-[0_0_6px_rgba(244,63,94,0.8)]'
              }`}
            />
            <span>
              {recordingState.isRecording
                ? formatRecDuration(recordingState.durationSeconds)
                : 'REC'}
            </span>
            {!recordingState.isRecording && recordingState.recordedBytes > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-sm bg-emerald-400 ring-2 ring-[#0f0b08]" />
            )}
          </button>

          {/* GO LIVE Hardware Key */}
          <button
            type="button"
            onClick={onToggleStreaming}
            className={`h-9 px-3 sm:px-4 rounded-lg border font-condensed text-[13px] font-black uppercase tracking-[0.08em] flex items-center gap-1.5 touch-manipulation transition active:scale-95 cursor-pointer ${
              isStreaming
                ? 'bg-rose-600 border-[#fbbf24] text-white shadow-[0_0_22px_rgba(232,67,10,0.65)] animate-pulse'
                : 'bg-gradient-to-r from-[#e8430a] to-[#ff6b1a] border-[#fbbf24]/50 text-white shadow-[0_0_16px_rgba(232,67,10,0.35)] hover:brightness-110'
            }`}
            title={isStreaming ? 'End Live Broadcast' : 'Go Live'}
          >
            <Radio size={14} strokeWidth={2.4} />
            <span className="whitespace-nowrap">
              {isStreaming
                ? relayStats && parseFloat(relayStats.mbSent) > 0
                  ? `${relayStats.mbSent}M`
                  : 'ON AIR'
                : 'GO LIVE'}
            </span>
          </button>

          {/* Right Console Dock Toggle (Fold/Tablet/Desktop) */}
          {showConsoleToggle && onToggleConsole && (
            <button
              type="button"
              onClick={onToggleConsole}
              className={`w-9 h-9 rounded-lg border flex items-center justify-center touch-manipulation transition cursor-pointer ${
                isConsoleOpen
                  ? 'bg-[#e8430a]/18 border-[#e8430a]/55 text-[#ff6b1a]'
                  : 'bg-[#1a130e] border-[#2d2119] text-[#d6cbbd] hover:text-white'
              }`}
              title={isConsoleOpen ? 'Hide control dock' : 'Show control dock'}
              aria-label={isConsoleOpen ? 'Hide control dock' : 'Show control dock'}
            >
              <PanelRight size={17} strokeWidth={2} />
            </button>
          )}

          {/* Studio Menu Key */}
          <button
            type="button"
            onClick={onTogglePopover}
            className={`w-9 h-9 rounded-lg border flex items-center justify-center touch-manipulation transition cursor-pointer ${
              isPopoverOpen
                ? 'bg-[#e8430a]/22 border-[#fbbf24]/70 text-[#fbbf24]'
                : 'bg-[#1a130e] hover:bg-[#261c15] border-[#2d2119] text-[#f2ede8]'
            }`}
            title="Studio Menu"
            aria-label="Open Studio Menu"
          >
            <Settings size={17} strokeWidth={2} />
          </button>
        </div>
      </div>
    </header>
  );
};

/* ════ 2. ALWAYS-VISIBLE ATEM-STYLE PROGRAM BUS (Scene Switcher Strip) ════ */
interface CourtProgramBusProps {
  scenes: Scene[];
  activeSceneId: string;
  compact?: boolean;
  onSelectScene: (id: string) => void;
  onAddScene: (name: string) => void;
  onTriggerInstantReplay: () => void;
  onTriggerTransition: () => void;
}

export const CourtProgramBus: React.FC<CourtProgramBusProps> = ({
  scenes,
  activeSceneId,
  compact = false,
  onSelectScene,
  onAddScene,
  onTriggerInstantReplay,
  onTriggerTransition,
}) => {
  return (
    <div
      className={`shrink-0 w-full bg-[#0f0b08] border-t border-[#2d2119] flex items-stretch gap-1.5 sm:gap-2 px-2 sm:px-3 pt-1.5 select-none ${
        compact ? 'pb-1.5 h-[62px]' : 'h-[calc(78px+env(safe-area-inset-bottom))]'
      }`}
      style={
        compact
          ? undefined
          : { paddingBottom: 'calc(0.375rem + env(safe-area-inset-bottom))' }
      }
    >
      {/* Left PGM Bus label + quick action keys */}
      <div className="hidden sm:flex items-center gap-1.5 pr-2 border-r border-[#2d2119] shrink-0">
        <div className="flex flex-col items-center justify-center px-1">
          <span className="font-condensed text-[11px] font-black uppercase tracking-[0.14em] text-[#fbbf24] leading-none">
            PGM
          </span>
          <span className="font-condensed text-[9px] font-bold uppercase tracking-[0.18em] text-[#d6cbbd]/55 leading-none mt-1">
            BUS
          </span>
        </div>

        <button
          type="button"
          onClick={onTriggerInstantReplay}
          className="h-full px-2.5 rounded-lg bg-[#fbbf24]/12 hover:bg-[#fbbf24]/22 border border-[#fbbf24]/45 text-[#fbbf24] flex flex-col items-center justify-center gap-0.5 touch-manipulation transition active:scale-95 cursor-pointer"
          title="Play 10s Slow-Mo Instant Replay"
        >
          <Zap size={15} strokeWidth={2.2} />
          <span className="font-condensed text-[9.5px] font-black uppercase tracking-wider leading-none">
            Replay
          </span>
        </button>

        <button
          type="button"
          onClick={onTriggerTransition}
          className="h-full px-2.5 rounded-lg bg-[#1a130e] hover:bg-[#261c15] border border-[#3a2818] text-[#f2ede8] flex flex-col items-center justify-center gap-0.5 touch-manipulation transition active:scale-95 cursor-pointer"
          title="Trigger Scene Transition"
        >
          <ArrowLeftRight size={14} strokeWidth={2.2} />
          <span className="font-condensed text-[9.5px] font-black uppercase tracking-wider leading-none">
            Cut
          </span>
        </button>
      </div>

      {/* Scrollable Illuminated Switcher Pads */}
      <div className="flex-1 min-w-0 flex items-stretch gap-1.5 overflow-x-auto no-scrollbar">
        {scenes.map((sc, idx) => {
          const isActive = sc.id === activeSceneId;
          const label = getShortSceneLabel(sc.name, sc.id);
          const num = String(idx + 1).padStart(2, '0');
          return (
            <button
              key={sc.id}
              type="button"
              onClick={() => onSelectScene(sc.id)}
              className={`shrink-0 ${
                compact ? 'min-w-[94px] max-w-[120px]' : 'min-w-[116px] max-w-[144px]'
              } rounded-lg border flex flex-col overflow-hidden text-left touch-manipulation transition active:scale-[0.97] cursor-pointer ${
                isActive
                  ? 'bg-[#22140d] border-[#e8430a] shadow-[0_0_16px_rgba(232,67,10,0.3)]'
                  : 'bg-[#17110d] hover:bg-[#211812] border-[#2d2119]'
              }`}
            >
              {/* Top illuminated tally LED bar */}
              <div
                className={`h-1 w-full shrink-0 ${
                  isActive ? 'bg-gradient-to-r from-[#e8430a] via-[#ff6b1a] to-[#fbbf24]' : 'bg-[#2a1f17]'
                }`}
              />
              <div className="flex-1 px-2 py-1 flex flex-col justify-between min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`font-mono text-[9.5px] font-black ${
                      isActive ? 'text-[#fbbf24]' : 'text-[#d6cbbd]/50'
                    }`}
                  >
                    {num}
                  </span>
                  {isActive && (
                    <span className="flex items-center gap-1 text-[8px] font-mono font-black uppercase text-[#ff6b1a]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#e8430a] animate-pulse" />
                      LIVE
                    </span>
                  )}
                </div>
                <div
                  className={`font-condensed ${
                    compact ? 'text-[12px]' : 'text-[13.5px]'
                  } font-black uppercase tracking-wide truncate leading-tight ${
                    isActive ? 'text-white' : 'text-[#d6cbbd]/85'
                  }`}
                >
                  {label}
                </div>
              </div>
            </button>
          );
        })}

        {/* Add Scene Hardware Key */}
        <button
          type="button"
          onClick={() => onAddScene(`Scene ${scenes.length + 1}`)}
          className={`shrink-0 ${
            compact ? 'min-w-[54px]' : 'min-w-[66px]'
          } rounded-lg border border-dashed border-[#3a2818] hover:border-[#ff6b1a]/70 bg-[#140e0b] hover:bg-[#1e1510] text-[#ff6b1a] flex flex-col items-center justify-center gap-0.5 touch-manipulation transition cursor-pointer`}
          title="Add New Scene"
        >
          <Plus size={16} strokeWidth={2.4} />
          <span className="font-condensed text-[9px] font-black uppercase tracking-wider leading-none">
            New
          </span>
        </button>
      </div>
    </div>
  );
};

/* ════ 3. DOCKED 5-TAB CONSOLE NAVIGATION BAR ════ */
export const CONSOLE_TABS: { id: StudioPanelTab; shortLabel: string; label: string; icon: React.ReactNode }[] = [
  { id: 'camera', shortLabel: 'CAM', label: 'Camera Control', icon: <Video size={16} strokeWidth={2.1} /> },
  { id: 'scoreboard', shortLabel: 'SCORE', label: 'Live Scoreboard', icon: <Tv size={16} strokeWidth={2.1} /> },
  { id: 'audio', shortLabel: 'MIXER', label: 'Audio Mixer', icon: <Mic size={16} strokeWidth={2.1} /> },
  { id: 'layers', shortLabel: 'LAYERS', label: 'Layers & Transitions', icon: <Layers size={16} strokeWidth={2.1} /> },
  { id: 'brand', shortLabel: 'BRAND', label: 'Brand & Overlays', icon: <Palette size={16} strokeWidth={2.1} /> },
];

interface CourtConsoleTabBarProps {
  activeTab: StudioPanelTab;
  onSelectTab: (tab: StudioPanelTab) => void;
}

export const CourtConsoleTabBar: React.FC<CourtConsoleTabBarProps> = ({
  activeTab,
  onSelectTab,
}) => {
  return (
    <div className="shrink-0 w-full bg-[#120d0a] border-b border-[#2a1e15] grid grid-cols-5 select-none">
      {CONSOLE_TABS.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelectTab(tab.id)}
            className={`h-[50px] flex flex-col items-center justify-center gap-0.5 border-b-[3px] touch-manipulation transition cursor-pointer ${
              isActive
                ? 'border-b-[#e8430a] bg-[#e8430a]/12 text-[#ff6b1a]'
                : 'border-b-transparent text-[#d6cbbd]/70 hover:text-white hover:bg-[#1a130e]'
            }`}
            title={tab.label}
            aria-label={tab.label}
          >
            {tab.icon}
            <span className="font-condensed text-[10px] font-black uppercase tracking-[0.08em] leading-none">
              {tab.shortLabel}
            </span>
          </button>
        );
      })}
    </div>
  );
};

/* ════ 4. PHONE LANDSCAPE RIGHT-EDGE BROADCAST RAIL ════ */
interface CourtLandscapeRailProps {
  activeTab: StudioPanelTab;
  isDrawerOpen: boolean;
  isStreaming: boolean;
  recordingState: RecordingState;
  isPopoverOpen: boolean;
  onSelectTab: (tab: StudioPanelTab) => void;
  onToggleStreaming: () => void;
  onToggleRecording: () => void;
  onTogglePopover: () => void;
}

export const CourtLandscapeRail: React.FC<CourtLandscapeRailProps> = ({
  activeTab,
  isDrawerOpen,
  isStreaming,
  recordingState,
  isPopoverOpen,
  onSelectTab,
  onToggleStreaming,
  onToggleRecording,
  onTogglePopover,
}) => {
  return (
    <aside
      className="shrink-0 h-full bg-[#0f0b08] border-l border-[#2d2119] flex flex-col items-center justify-between py-1.5 px-1.5 select-none z-30 overflow-y-auto no-scrollbar"
      style={{
        width: 'calc(64px + env(safe-area-inset-right))',
        paddingRight: 'calc(0.375rem + env(safe-area-inset-right))',
        paddingTop: 'calc(0.375rem + env(safe-area-inset-top))',
        paddingBottom: 'calc(0.375rem + env(safe-area-inset-bottom))',
      }}
    >
      {/* Top Broadcast Keys: LIVE & REC */}
      <div className="w-full flex flex-col gap-1">
        <button
          type="button"
          onClick={onToggleStreaming}
          className={`w-full min-h-[38px] rounded-lg border flex flex-col items-center justify-center gap-0.5 touch-manipulation transition active:scale-95 cursor-pointer ${
            isStreaming
              ? 'bg-rose-600 border-[#fbbf24] text-white animate-pulse'
              : 'bg-gradient-to-b from-[#e8430a] to-[#c93404] border-[#fbbf24]/50 text-white'
          }`}
          title={isStreaming ? 'End Live Broadcast' : 'Go Live'}
        >
          <Radio size={14} strokeWidth={2.4} />
          <span className="font-condensed text-[9px] font-black uppercase tracking-wider leading-none">
            {isStreaming ? 'ON AIR' : 'LIVE'}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleRecording}
          className={`w-full min-h-[34px] rounded-lg border flex flex-col items-center justify-center gap-0.5 touch-manipulation transition active:scale-95 cursor-pointer ${
            recordingState.isRecording
              ? 'bg-rose-600 border-rose-300 text-white'
              : 'bg-[#1a130e] border-[#3a2818] text-[#f2ede8]'
          }`}
          title={recordingState.isRecording ? 'Stop Recording' : 'Record MP4'}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              recordingState.isRecording ? 'bg-white animate-pulse' : 'bg-rose-500'
            }`}
          />
          <span className="font-mono text-[8px] font-black leading-none">
            {recordingState.isRecording
              ? formatRecDuration(recordingState.durationSeconds)
              : 'REC'}
          </span>
        </button>
      </div>

      {/* Middle 5 Hardware Tab Keys */}
      <div className="w-full flex flex-col gap-1 my-1 py-1 border-y border-[#2a1e15]">
        {CONSOLE_TABS.map((tab) => {
          const isActive = isDrawerOpen && activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`w-full min-h-[38px] rounded-lg border flex flex-col items-center justify-center gap-0.5 touch-manipulation transition cursor-pointer ${
                isActive
                  ? 'bg-[#e8430a]/22 border-[#e8430a] text-[#ff6b1a]'
                  : 'bg-[#16100c] border-[#261b14] text-[#d6cbbd]/80 hover:text-white'
              }`}
              title={tab.label}
              aria-label={tab.label}
            >
              {tab.icon}
              <span className="font-condensed text-[8.5px] font-black uppercase tracking-wider leading-none">
                {tab.shortLabel}
              </span>
            </button>
          );
        })}
      </div>

      {/* Bottom Menu Key */}
      <button
        type="button"
        onClick={onTogglePopover}
        className={`w-full min-h-[36px] rounded-lg border flex flex-col items-center justify-center gap-0.5 touch-manipulation transition cursor-pointer ${
          isPopoverOpen
            ? 'bg-[#e8430a]/20 border-[#fbbf24] text-[#fbbf24]'
            : 'bg-[#16100c] border-[#261b14] text-[#d6cbbd]'
        }`}
        title="Studio Menu"
        aria-label="Open Studio Menu"
      >
        <Settings size={15} strokeWidth={2} />
        <span className="font-condensed text-[8px] font-black uppercase tracking-wider leading-none">
          MENU
        </span>
      </button>
    </aside>
  );
};
