'use client';

import React from 'react';
import Link from 'next/link';
import {
  Video,
  Mic,
  Layers,
  Palette,
  Monitor,
  Zap,
  Radio,
  Send,
  Settings,
  Plus,
  PanelLeft,
  ChevronUp,
  ChevronDown,
  LayoutGrid,
} from 'lucide-react';
import { ActiveScoreboardStyle, LeaguePackId, Scene } from '@/types/broadcast';
import {
  LEAGUE_PACKS,
  LEAGUE_PACK_LIST,
  SCOREBOARD_STYLES,
  getSceneLeagueTemplate,
} from '@/services/leagueTemplates';
import { RecordingState } from '@/services/recorder';
import { StudioPanelTab } from '@/components/studio/CourtGlassControls';
import {
  ScenePreviewGlyph,
  getSceneVariant,
  getShortSceneLabel,
} from '@/components/studio/CourtInspector';

function formatRecDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

function getCourtShortCode(court: string): string {
  const m = court.match(/Court\s*(\d)/i);
  return m ? `C${m[1]}` : 'C1';
}

/* ════ 1. UNIFIED TOP ACTION BAR (ALL 4 FORM FACTORS) ════ */
interface CourtTopActionBarProps {
  compact?: boolean;
  showSidebarToggle?: boolean;
  isSidebarOpen?: boolean;
  onToggleSidebar?: () => void;
  assignedCourt: string;
  isScoreboardConnected: boolean;
  isStreaming: boolean;
  recordingState: RecordingState;
  relayStats?: { connected: boolean; mbSent: string; status: string };
  resolutionPreset: '720p30' | '1080p30' | '1080p60' | '4k30';
  hasPlatformConnected: boolean;
  isPopoverOpen: boolean;
  onOpenScoreboard: () => void;
  onTriggerInstantReplay: () => void;
  onToggleRecording: () => void;
  onToggleStreaming: () => void;
  onCycleResolution: () => void;
  onOpenPlatforms: () => void;
  onTogglePopover: () => void;
}

export const CourtTopActionBar: React.FC<CourtTopActionBarProps> = ({
  compact = false,
  showSidebarToggle = false,
  isSidebarOpen = true,
  onToggleSidebar,
  assignedCourt,
  isScoreboardConnected,
  isStreaming,
  recordingState,
  relayStats,
  resolutionPreset,
  hasPlatformConnected,
  isPopoverOpen,
  onOpenScoreboard,
  onTriggerInstantReplay,
  onToggleRecording,
  onToggleStreaming,
  onCycleResolution,
  onOpenPlatforms,
  onTogglePopover,
}) => {
  const resLabel =
    resolutionPreset === '4k30'
      ? compact
        ? '4K•30'
        : '4K • 30'
      : resolutionPreset === '720p30'
        ? compact
          ? '720p•30'
          : '720p • 30'
        : resolutionPreset === '1080p60'
          ? compact
            ? '1080p•60'
            : '1080p • 60'
          : compact
            ? '1080p•30'
            : '1080p • 30';

  const courtCode = getCourtShortCode(assignedCourt);
  const btnHeight = compact ? 'h-8' : 'h-9';

  return (
    <header
      className="shrink-0 w-full bg-[#0f0b08] border-t-2 border-t-[#e8430a] border-b border-b-[#e8430a]/30 select-none z-30"
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingRight: 'env(safe-area-inset-right)',
        paddingLeft: compact || (showSidebarToggle && isSidebarOpen) ? undefined : 'env(safe-area-inset-left)',
      }}
    >
      <div
        className={`${
          compact ? 'h-11 px-1.5 sm:px-2.5 gap-1' : 'h-[52px] px-2 sm:px-3.5 gap-1.5 sm:gap-2'
        } flex items-center justify-between min-w-0 overflow-x-auto no-scrollbar`}
      >
        {/* LEFT: Sidebar Restore + Brand Icon + SCORE + REPLAY */}
        <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 shrink-0">
          {showSidebarToggle && !isSidebarOpen && onToggleSidebar && (
            <button
              type="button"
              onClick={onToggleSidebar}
              className={`${btnHeight} ${
                compact ? 'w-8' : 'w-9'
              } rounded-lg bg-[#1a130e] hover:bg-[#261c15] border border-[#e8430a]/45 text-[#ff6b1a] flex items-center justify-center shrink-0 touch-manipulation transition cursor-pointer`}
              title="Show sidebar"
              aria-label="Show sidebar"
            >
              <PanelLeft size={16} strokeWidth={2.2} />
            </button>
          )}

          <Link
            href="/"
            className="flex items-center gap-1.5 sm:gap-2 shrink-0 touch-manipulation group"
            title="Hoop Culture Home"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/hc-live-app-icon.png"
              alt="Hoop Culture Live"
              className={`${compact ? 'w-7 h-7' : 'w-8 h-8'} rounded-lg object-contain shrink-0`}
            />
            {!compact && (
              <div className="hidden sm:flex flex-col leading-none">
                <span className="font-condensed text-[14px] font-black uppercase tracking-[0.06em] text-white whitespace-nowrap">
                  Hoop Culture
                </span>
                <span className="font-condensed text-[9px] font-extrabold uppercase tracking-[0.2em] text-[#ff6b1a] mt-0.5 whitespace-nowrap">
                  Live
                </span>
              </div>
            )}
          </Link>

          {!compact && (
            <span className="hidden md:inline-flex items-center px-1.5 py-0.5 rounded bg-[#fbbf24]/15 border border-[#fbbf24]/40 font-mono text-[10px] font-black text-[#fbbf24] shrink-0">
              {courtCode}
            </span>
          )}

          {/* SCORE quick key */}
          <button
            type="button"
            onClick={onOpenScoreboard}
            className={`relative ${btnHeight} ${
              compact ? 'px-1.5' : 'px-2 sm:px-2.5'
            } rounded-lg border border-[#2d2119] bg-[#16100c] hover:bg-[#221913] hover:border-[#ff6b1a]/50 text-[#f2ede8] flex items-center gap-1 shrink-0 touch-manipulation transition active:scale-95 cursor-pointer`}
            title="Open Live Scoreboard"
            aria-label="Open Live Scoreboard"
          >
            <Monitor size={14} className={isScoreboardConnected ? 'text-emerald-400' : 'text-[#fbbf24]'} strokeWidth={2.2} />
            <span className={`${compact ? 'hidden' : 'hidden sm:inline'} font-condensed text-[11px] font-black uppercase tracking-wider`}>
              Score
            </span>
            <span
              className={`absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full ring-2 ring-[#0f0b08] ${
                isScoreboardConnected ? 'bg-emerald-400' : 'bg-[#fbbf24]'
              }`}
            />
          </button>

          {/* REPLAY quick key */}
          <button
            type="button"
            onClick={onTriggerInstantReplay}
            className={`${compact ? 'flex h-8 px-1.5' : 'hidden sm:flex h-9 px-2.5'} rounded-lg bg-[#fbbf24]/12 hover:bg-[#fbbf24]/22 border border-[#fbbf24]/45 text-[#fbbf24] items-center gap-1 shrink-0 touch-manipulation transition active:scale-95 cursor-pointer`}
            title="Play 10s Slow-Mo Instant Replay"
            aria-label="Play 10s Slow-Mo Instant Replay"
          >
            <Zap size={14} strokeWidth={2.3} />
            <span className={`${compact ? 'hidden' : 'hidden md:inline'} font-condensed text-[11px] font-black uppercase tracking-wider`}>
              Replay
            </span>
          </button>
        </div>

        {/* CENTER: Bold Rectangular REC + GO LIVE / ON AIR Hardware Keys */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleRecording}
            className={`relative ${btnHeight} ${
              compact ? 'px-2 text-[10px]' : 'px-2.5 sm:px-3 text-[11px]'
            } rounded-lg border font-mono font-black uppercase tracking-wider flex items-center gap-1.5 touch-manipulation transition active:scale-95 cursor-pointer ${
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
            <span className="whitespace-nowrap">
              {recordingState.isRecording
                ? formatRecDuration(recordingState.durationSeconds)
                : 'REC'}
            </span>
            {!recordingState.isRecording && recordingState.recordedBytes > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-sm bg-emerald-400 ring-2 ring-[#0f0b08]" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleStreaming}
            className={`${btnHeight} ${
              compact ? 'px-2.5 text-[11.5px]' : 'px-3 sm:px-4 text-[13px]'
            } rounded-lg border font-condensed font-black uppercase tracking-[0.08em] flex items-center gap-1.5 touch-manipulation transition active:scale-95 cursor-pointer ${
              isStreaming
                ? 'bg-rose-600 border-[#fbbf24] text-white shadow-[0_0_22px_rgba(232,67,10,0.65)] animate-pulse'
                : 'bg-gradient-to-r from-[#e8430a] to-[#ff6b1a] border-[#fbbf24]/50 text-white shadow-[0_0_16px_rgba(232,67,10,0.35)] hover:brightness-110'
            }`}
            title={isStreaming ? 'End Live Broadcast' : 'Go Live'}
          >
            <Radio size={compact ? 12 : 14} strokeWidth={2.4} />
            <span className="whitespace-nowrap">
              {isStreaming
                ? relayStats && parseFloat(relayStats.mbSent) > 0
                  ? `${relayStats.mbSent}M`
                  : 'ON AIR'
                : 'GO LIVE'}
            </span>
          </button>
        </div>

        {/* RIGHT: Resolution Telemetry + Platforms Sync + Settings */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onCycleResolution}
            className={`${
              compact ? 'flex h-8 px-1.5 text-[9.5px]' : 'hidden sm:flex h-9 px-2.5 text-[10.5px]'
            } rounded-lg bg-[#16100c] hover:bg-[#221913] border border-[#2d2119] font-mono font-bold text-[#f2ede8] items-center gap-1 touch-manipulation transition cursor-pointer whitespace-nowrap`}
            title="Cycle camera resolution & frame rate"
          >
            <span>{resLabel}</span>
          </button>

          <button
            type="button"
            onClick={onOpenPlatforms}
            className={`relative ${btnHeight} ${
              compact ? 'px-2' : 'px-2 sm:px-2.5'
            } rounded-lg bg-[#16100c] hover:bg-[#221913] border border-[#2d2119] hover:border-[#ff6b1a]/45 text-[#f2ede8] flex items-center gap-1.5 touch-manipulation transition cursor-pointer`}
            title="Connected Broadcast Platforms"
            aria-label="Connected Broadcast Platforms"
          >
            <Send size={14} className="text-sky-300" strokeWidth={2.1} />
            <span
              className={`${
                compact ? 'hidden' : 'hidden sm:inline-block'
              } w-2 h-2 rounded-full ${hasPlatformConnected ? 'bg-emerald-400' : 'bg-[#fbbf24]'}`}
            />
          </button>

          <button
            type="button"
            onClick={onTogglePopover}
            className={`${btnHeight} ${
              compact ? 'w-8' : 'w-9'
            } rounded-lg border flex items-center justify-center touch-manipulation transition cursor-pointer ${
              isPopoverOpen
                ? 'bg-[#e8430a]/22 border-[#fbbf24]/70 text-[#fbbf24]'
                : 'bg-[#1a130e] hover:bg-[#261c15] border-[#2d2119] text-[#f2ede8]'
            }`}
            title="Studio Menu"
            aria-label="Open Studio Menu"
          >
            <Settings size={compact ? 15 : 17} strokeWidth={2} />
          </button>
        </div>
      </div>
    </header>
  );
};

/* ════ 2. LEFT COLLAPSIBLE SIDEBAR HEADER (FOLD / TABLET / DESKTOP) ════ */
export const SIDEBAR_TABS: { id: Exclude<StudioPanelTab, 'scenes'>; shortLabel: string; label: string; icon: React.ReactNode }[] = [
  { id: 'camera', shortLabel: 'CAM', label: 'Camera Control', icon: <Video size={15} strokeWidth={2.1} /> },
  { id: 'audio', shortLabel: 'MIC', label: 'Audio Mixer', icon: <Mic size={15} strokeWidth={2.1} /> },
  { id: 'layers', shortLabel: 'DECK', label: 'Layers & Scoreboard Deck', icon: <Layers size={15} strokeWidth={2.1} /> },
  { id: 'brand', shortLabel: 'BRAND', label: 'Brand Kit & Graphics', icon: <Palette size={15} strokeWidth={2.1} /> },
];

interface CourtLeftSidebarHeaderProps {
  activeTab: StudioPanelTab;
  onSelectTab: (tab: StudioPanelTab) => void;
  onCollapseSidebar: () => void;
}

export const CourtLeftSidebarHeader: React.FC<CourtLeftSidebarHeaderProps> = ({
  activeTab,
  onSelectTab,
  onCollapseSidebar,
}) => {
  return (
    <div
      className="shrink-0 w-full bg-[#120e0b] border-t-2 border-t-[#e8430a] border-b border-b-[#2a1e15] px-2 pb-1.5 select-none"
      style={{ paddingTop: 'calc(0.375rem + env(safe-area-inset-top))' }}
    >
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onCollapseSidebar}
          className="w-9 h-[42px] shrink-0 rounded-lg bg-[#1a130e] hover:bg-[#261c15] border border-[#2d2119] hover:border-[#e8430a]/50 text-[#d6cbbd] hover:text-white flex items-center justify-center touch-manipulation transition cursor-pointer"
          title="Collapse sidebar"
          aria-label="Collapse sidebar"
        >
          <PanelLeft size={16} strokeWidth={2.1} />
        </button>

        <div className="grid grid-cols-4 gap-1 flex-1 min-w-0">
          {SIDEBAR_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`h-[42px] rounded-lg border flex flex-col items-center justify-center gap-0.5 touch-manipulation transition cursor-pointer ${
                  isActive
                    ? 'bg-[#e8430a]/20 border-[#e8430a] text-[#ff6b1a] shadow-[0_0_12px_rgba(232,67,10,0.28)]'
                    : 'bg-[#16100c] border-[#261b14] text-[#d6cbbd]/75 hover:text-white hover:bg-[#1e1610]'
                }`}
                title={tab.label}
                aria-label={tab.label}
              >
                {tab.icon}
                <span className="font-condensed text-[9.5px] font-black uppercase tracking-[0.08em] leading-none">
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

/* ════ 3. COLLAPSIBLE BOTTOM SCENES DRAWER (FOLD / TABLET / DESKTOP) ════ */
interface CourtBottomScenesDrawerProps {
  isOpen: boolean;
  onToggleOpen: () => void;
  scenes: Scene[];
  activeSceneId: string;
  onSelectScene: (id: string) => void;
  onAddScene: (name: string) => void;
  activeLeaguePack: LeaguePackId;
  onSelectLeaguePack: (pack: LeaguePackId) => void;
  activeScoreboardStyle: ActiveScoreboardStyle;
  onSelectScoreboardStyle: (style: ActiveScoreboardStyle) => void;
  hasLeftSidebar?: boolean;
}

export const CourtBottomScenesDrawer: React.FC<CourtBottomScenesDrawerProps> = ({
  isOpen,
  onToggleOpen,
  scenes,
  activeSceneId,
  onSelectScene,
  onAddScene,
  activeLeaguePack,
  onSelectLeaguePack,
  activeScoreboardStyle,
  onSelectScoreboardStyle,
  hasLeftSidebar = true,
}) => {
  const activeScene = scenes.find((s) => s.id === activeSceneId) || scenes[0];
  const activeLabel = activeScene ? getShortSceneLabel(activeScene.name, activeScene.id) : 'Court';
  const leagueShort = LEAGUE_PACKS[activeLeaguePack]?.short || 'HC';

  return (
    <section
      className="shrink-0 w-full bg-[#120e0b] border-t border-[#2a1e15] select-none z-20"
      style={{
        paddingBottom: 'env(safe-area-inset-bottom)',
        paddingRight: 'env(safe-area-inset-right)',
        paddingLeft: hasLeftSidebar ? undefined : 'env(safe-area-inset-left)',
      }}
    >
      {/* Collapsed / Header Strip */}
      <div className="h-[44px] px-2.5 sm:px-3.5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onAddScene(`Scene ${scenes.length + 1}`)}
          className="h-8 px-2.5 rounded-lg bg-[#1a130e] hover:bg-[#261c15] border border-[#3a2818] hover:border-[#ff6b1a]/60 text-[#ff6b1a] font-condensed text-[11px] font-black uppercase tracking-wider flex items-center gap-1 shrink-0 touch-manipulation transition cursor-pointer"
          title="Add New Scene"
        >
          <Plus size={13} strokeWidth={2.5} />
          <span>New</span>
        </button>

        <button
          type="button"
          onClick={onToggleOpen}
          className="flex-1 min-w-0 h-8 flex items-center justify-center gap-2 touch-manipulation cursor-pointer group"
          title={isOpen ? 'Collapse Court Scenes' : 'Expand Court Scenes'}
        >
          <span className="font-condensed text-[11px] font-black uppercase tracking-[0.16em] text-[#d6cbbd]/80 group-hover:text-white whitespace-nowrap">
            Court Scenes
          </span>
          <span className="px-1.5 py-0.5 rounded bg-[#e8430a]/20 border border-[#e8430a]/55 text-[#ff6b1a] font-mono text-[9.5px] font-black uppercase tracking-wider shrink-0">
            {leagueShort}
          </span>
          <span className="text-[#d6cbbd]/40">·</span>
          <span className="px-2 py-0.5 rounded bg-[#fbbf24]/15 border border-[#fbbf24]/45 text-[#fbbf24] font-condensed text-[11px] font-black uppercase tracking-wider truncate max-w-[200px]">
            {activeLabel}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleOpen}
          className="w-8 h-8 rounded-lg bg-[#1a130e] hover:bg-[#261c15] border border-[#2d2119] text-[#d6cbbd] hover:text-white flex items-center justify-center shrink-0 touch-manipulation transition cursor-pointer"
          title={isOpen ? 'Collapse scenes drawer' : 'Expand scenes drawer'}
          aria-label={isOpen ? 'Collapse scenes drawer' : 'Expand scenes drawer'}
        >
          {isOpen ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
        </button>
      </div>

      {/* Expandable League Switcher Toolbar + 16:9 Visual Scene Cards Grid */}
      {isOpen && (
        <div
          className="border-t border-[#2a1e15] bg-[#0b0806] overflow-y-auto no-scrollbar p-2.5 sm:p-3 space-y-2.5"
          style={{ height: 'clamp(275px, 46dvh, 390px)' }}
        >
          {/* Compact 1-Tap League Pack & Scoreboard Style Switcher Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#241a13]">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {LEAGUE_PACK_LIST.map((pack) => {
                const isSelected = activeLeaguePack === pack.id;
                return (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => onSelectLeaguePack(pack.id)}
                    className={`h-8 px-2 rounded-lg border flex items-center gap-1.5 shrink-0 touch-manipulation transition active:scale-[0.98] cursor-pointer ${
                      isSelected
                        ? 'bg-[#e8430a]/22 border-[#e8430a] text-white shadow-[0_0_12px_rgba(232,67,10,0.32)]'
                        : 'bg-[#140e0b] border-[#2d2119] text-[#d6cbbd]/80 hover:text-white hover:border-[#ff6b1a]/50'
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={pack.logoUrl}
                      alt={pack.name}
                      className="w-4 h-4 rounded object-contain shrink-0 bg-black/40"
                    />
                    <span className="font-condensed text-[11px] font-black uppercase tracking-wide whitespace-nowrap">
                      {pack.name}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {SCOREBOARD_STYLES.map((sb) => {
                const isSelected = activeScoreboardStyle === sb.id;
                return (
                  <button
                    key={sb.id}
                    type="button"
                    onClick={() => onSelectScoreboardStyle(sb.id)}
                    className={`h-8 px-2 rounded-lg border font-condensed text-[10.5px] font-black uppercase tracking-wider shrink-0 touch-manipulation transition cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'bg-[#e8430a]/24 border-[#e8430a] text-[#fbbf24] shadow-[0_0_10px_rgba(232,67,10,0.28)]'
                        : 'bg-[#140e0b] border-[#2d2119] text-[#d6cbbd]/75 hover:text-white hover:border-[#ff6b1a]/45'
                    }`}
                  >
                    {sb.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {scenes.map((sc, idx) => {
              const isActive = sc.id === activeSceneId;
              const label = getShortSceneLabel(sc.name, sc.id);
              const variant = getSceneVariant(sc.name, sc.id);
              const tpl = getSceneLeagueTemplate(sc);
              const num = String(idx + 1).padStart(2, '0');
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => onSelectScene(sc.id)}
                  className={`group rounded-lg overflow-hidden border text-left touch-manipulation transition active:scale-[0.98] cursor-pointer flex flex-col bg-[#140e0b] ${
                    isActive
                      ? 'border-[#e8430a] ring-1 ring-[#e8430a]/60 shadow-[0_0_16px_rgba(232,67,10,0.34)]'
                      : 'border-[#2d2119] hover:border-[#ff6b1a]/50'
                  }`}
                >
                  <div className="relative w-full aspect-video overflow-hidden">
                    <ScenePreviewGlyph
                      variant={variant}
                      count={sc.sources.length}
                      leagueId={tpl?.leagueId || activeLeaguePack}
                      templateVariant={tpl?.variant}
                      scoreboardStyle={activeScoreboardStyle}
                    />
                    <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/75 border border-white/10 font-mono text-[9px] font-black text-[#fbbf24]">
                      {num}
                    </span>
                    {isActive && (
                      <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-[#e8430a] border border-[#fbbf24]/60 text-[8.5px] font-mono font-black uppercase tracking-wider text-white flex items-center gap-1 shadow">
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                        On Air
                      </span>
                    )}
                  </div>
                  <div className="px-2 py-1.5 bg-[#16100c] border-t border-[#261b14] flex items-center justify-between gap-1">
                    <span
                      className={`font-condensed text-[12px] font-black uppercase tracking-wide truncate ${
                        isActive ? 'text-white' : 'text-[#d6cbbd]/85 group-hover:text-white'
                      }`}
                    >
                      {label}
                    </span>
                    <span className="font-mono text-[9px] text-[#d6cbbd]/45 shrink-0">{sc.sources.length}L</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};

/* ════ 4. PHONE 5-KEY DOCK (PORTRAIT BOTTOM / LANDSCAPE LEFT RAIL) ════ */
export const PHONE_DOCK_TABS: { id: StudioPanelTab; shortLabel: string; label: string; icon: React.ReactNode }[] = [
  { id: 'camera', shortLabel: 'CAM', label: 'Camera Control', icon: <Video size={16} strokeWidth={2.1} /> },
  { id: 'audio', shortLabel: 'MIC', label: 'Audio Mixer', icon: <Mic size={16} strokeWidth={2.1} /> },
  { id: 'layers', shortLabel: 'DECK', label: 'Layers & Scoreboard Deck', icon: <Layers size={16} strokeWidth={2.1} /> },
  { id: 'brand', shortLabel: 'BRAND', label: 'Brand Kit & Graphics', icon: <Palette size={16} strokeWidth={2.1} /> },
  { id: 'scenes', shortLabel: 'SCENES', label: 'Court Scenes', icon: <LayoutGrid size={16} strokeWidth={2.1} /> },
];

interface CourtPhoneDockProps {
  orientation: 'horizontal' | 'vertical';
  activeTab: StudioPanelTab;
  isDrawerOpen?: boolean;
  onSelectTab: (tab: StudioPanelTab) => void;
}

export const CourtPhoneDock: React.FC<CourtPhoneDockProps> = ({
  orientation,
  activeTab,
  isDrawerOpen = true,
  onSelectTab,
}) => {
  if (orientation === 'vertical') {
    return (
      <nav
        aria-label="Studio Controls"
        className="shrink-0 h-full bg-[#0f0b08] border-r border-[#2d2119] flex flex-col items-center justify-center gap-1.5 select-none overflow-y-auto no-scrollbar"
        style={{
          width: 'calc(58px + env(safe-area-inset-left))',
          paddingLeft: 'calc(0.35rem + env(safe-area-inset-left))',
          paddingRight: '0.35rem',
          paddingTop: 'calc(0.35rem + env(safe-area-inset-top))',
          paddingBottom: 'calc(0.35rem + env(safe-area-inset-bottom))',
        }}
      >
        {PHONE_DOCK_TABS.map((tab) => {
          const isActive = isDrawerOpen && activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`w-full min-h-[46px] rounded-lg border flex flex-col items-center justify-center gap-0.5 touch-manipulation transition cursor-pointer ${
                isActive
                  ? 'bg-[#e8430a]/22 border-[#e8430a] text-[#ff6b1a] shadow-[0_0_12px_rgba(232,67,10,0.3)]'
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
      </nav>
    );
  }

  return (
    <nav
      aria-label="Studio Controls"
      className="shrink-0 w-full bg-[#0f0b08] border-t border-[#2d2119] grid grid-cols-5 gap-1 px-2 pt-1.5 pb-[calc(0.4rem+env(safe-area-inset-bottom))] select-none"
    >
      {PHONE_DOCK_TABS.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelectTab(tab.id)}
            className={`min-h-[46px] rounded-lg border flex flex-col items-center justify-center gap-0.5 touch-manipulation transition cursor-pointer ${
              isActive
                ? 'bg-[#e8430a]/22 border-[#e8430a] text-[#ff6b1a] shadow-[0_0_12px_rgba(232,67,10,0.3)]'
                : 'bg-[#16100c] border-[#261b14] text-[#d6cbbd]/75 hover:text-white'
            }`}
            title={tab.label}
            aria-label={tab.label}
          >
            {tab.icon}
            <span className="font-condensed text-[9.5px] font-black uppercase tracking-[0.08em] leading-none">
              {tab.shortLabel}
            </span>
          </button>
        );
      })}
    </nav>
  );
};
