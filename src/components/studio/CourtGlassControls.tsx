'use client';

import React from 'react';
import Link from 'next/link';
import {
  Video,
  Mic,
  Layers,
  SlidersHorizontal,
  LayoutGrid,
  Radio,
  Monitor,
  Settings,
  Maximize2,
  Palette,
  Zap,
  Cloud,
  MapPin,
  Activity,
  ExternalLink,
  LogIn,
  LogOut,
  Download,
  UserPlus,
  Check,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { RecordingState } from '@/services/recorder';
import { StreamDestinations } from '@/types/streamlabs';

export type StudioPanelTab = 'camera' | 'audio' | 'layers' | 'adjust' | 'scenes';

const HARDWOOD_GLASS =
  'bg-[#1a130e]/85 hover:bg-[#261b14]/90 backdrop-blur-2xl border border-[#ff6b1a]/25 shadow-[0_8px_28px_rgba(0,0,0,0.6)]';

function formatRecDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

interface CourtActionButtonsProps {
  layout: 'portrait-top' | 'landscape-float';
  isStreaming: boolean;
  isScoreboardConnected: boolean;
  recordingState: RecordingState;
  relayStats?: { connected: boolean; mbSent: string; status: string };
  isPopoverOpen: boolean;
  isScoreboardActive: boolean;
  onToggleRecording: () => void;
  onToggleStreaming: () => void;
  onOpenScoreboardTab: () => void;
  onTogglePopover: () => void;
}

export const CourtActionButtons: React.FC<CourtActionButtonsProps> = ({
  layout,
  isStreaming,
  isScoreboardConnected,
  recordingState,
  relayStats,
  isPopoverOpen,
  isScoreboardActive,
  onToggleRecording,
  onToggleStreaming,
  onOpenScoreboardTab,
  onTogglePopover,
}) => {
  const recordBtn = (
    <button
      type="button"
      onClick={onToggleRecording}
      className={`relative min-h-[44px] min-w-[44px] h-11 rounded-full flex items-center justify-center touch-manipulation transition active:scale-95 ${
        recordingState.isRecording
          ? 'px-3 gap-1.5 bg-rose-600 border border-rose-300/70 text-white shadow-[0_8px_28px_rgba(225,29,72,0.5)]'
          : `px-2.5 gap-1.5 text-[#f2ede8] ${HARDWOOD_GLASS}`
      }`}
      title={recordingState.isRecording ? 'Stop Recording' : 'Record Local MP4'}
      aria-label={recordingState.isRecording ? 'Stop recording' : 'Start recording'}
    >
      <span
        className={`w-3 h-3 rounded-full shrink-0 ${
          recordingState.isRecording
            ? 'bg-white animate-pulse'
            : 'bg-rose-500 ring-2 ring-rose-400/40'
        }`}
      />
      <span className="font-mono text-[11px] font-black tracking-wide leading-none">
        {recordingState.isRecording
          ? formatRecDuration(recordingState.durationSeconds)
          : 'REC'}
      </span>
      {!recordingState.isRecording && recordingState.recordedBytes > 0 && (
        <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#080605]" />
      )}
    </button>
  );

  const liveBtn = (
    <button
      type="button"
      onClick={onToggleStreaming}
      className={`relative min-h-[44px] min-w-[44px] h-11 px-3 gap-1.5 rounded-full flex items-center justify-center touch-manipulation transition active:scale-95 ${
        isStreaming
          ? 'bg-[#e8430a] border border-[#fbbf24]/70 text-white shadow-[0_8px_28px_rgba(232,67,10,0.6)] animate-pulse'
          : 'bg-[#e8430a]/20 hover:bg-[#e8430a]/35 border border-[#ff6b1a]/60 text-[#ff9352] shadow-[0_8px_28px_rgba(0,0,0,0.6)] backdrop-blur-2xl'
      }`}
      title={isStreaming ? 'End Live Broadcast' : 'Go Live'}
      aria-label={isStreaming ? 'End live broadcast' : 'Go live'}
    >
      <Radio size={17} strokeWidth={2.2} />
      <span className="font-mono text-[11px] font-black uppercase tracking-wide leading-none">
        {isStreaming && relayStats && parseFloat(relayStats.mbSent) > 0
          ? `${relayStats.mbSent}M`
          : 'LIVE'}
      </span>
    </button>
  );

  const groupedPill = (
    <div
      className={`h-11 rounded-full px-1 flex items-center gap-0.5 ${HARDWOOD_GLASS}`}
    >
      <button
        type="button"
        onClick={onOpenScoreboardTab}
        className={`min-w-[44px] min-h-[44px] w-11 h-10 rounded-full flex items-center justify-center touch-manipulation transition active:scale-95 ${
          isScoreboardActive
            ? 'bg-[#e8430a]/25 text-[#fbbf24]'
            : 'text-[#f2ede8]/90 hover:text-white hover:bg-white/10'
        }`}
        title="Scoreboard & Layers"
        aria-label="Open Scoreboard and Layers"
      >
        <Monitor size={18} strokeWidth={2} />
      </button>
      <button
        type="button"
        onClick={onTogglePopover}
        className={`min-w-[44px] min-h-[44px] w-11 h-10 rounded-full flex items-center justify-center touch-manipulation transition active:scale-95 ${
          isPopoverOpen
            ? 'bg-[#e8430a]/25 text-[#fbbf24]'
            : 'text-[#f2ede8]/90 hover:text-white hover:bg-white/10'
        }`}
        title="Studio Menu & Settings"
        aria-label="Open Studio Menu"
      >
        <Settings size={18} strokeWidth={2} />
      </button>
    </div>
  );

  const emblemBtn = (
    <Link
      href="/"
      className={`relative min-w-[44px] min-h-[44px] w-11 h-11 rounded-full flex items-center justify-center shrink-0 touch-manipulation transition active:scale-95 ${HARDWOOD_GLASS}`}
      title="Hoop Culture Home"
      aria-label="Hoop Culture Home"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/hoop-culture-logo2.png" alt="Hoop Culture" className="w-6 h-6 object-contain" />
      <span
        className={`absolute bottom-0.5 right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-[#080605] ${
          isStreaming
            ? 'bg-rose-500 animate-pulse'
            : isScoreboardConnected
              ? 'bg-emerald-400'
              : 'bg-[#fbbf24]'
        }`}
      />
    </Link>
  );

  if (layout === 'portrait-top') {
    return (
      <div
        className="w-full shrink-0 flex items-center justify-between gap-1.5 px-2.5 pb-2 z-40 select-none"
        style={{
          paddingTop: 'calc(0.45rem + env(safe-area-inset-top))',
          paddingLeft: 'calc(0.65rem + env(safe-area-inset-left))',
          paddingRight: 'calc(0.65rem + env(safe-area-inset-right))',
        }}
      >
        {emblemBtn}
        <div className="flex items-center gap-1.5 shrink-0">
          {recordBtn}
          {liveBtn}
          {groupedPill}
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed z-40 flex items-center gap-2 select-none"
      style={{
        top: 'calc(0.65rem + env(safe-area-inset-top))',
        right: 'calc(0.75rem + env(safe-area-inset-right))',
      }}
    >
      {emblemBtn}
      {recordBtn}
      {liveBtn}
      {groupedPill}
    </div>
  );
};

interface CourtDockCapsuleProps {
  orientation: 'horizontal' | 'vertical';
  activeTab: StudioPanelTab | null;
  onSelectTab: (tab: StudioPanelTab) => void;
}

const DOCK_ITEMS: { id: Exclude<StudioPanelTab, 'scenes'>; label: string; shortLabel: string; icon: React.ReactNode }[] = [
  { id: 'camera', label: 'Camera Controls', shortLabel: 'CAM', icon: <Video size={18} strokeWidth={2} /> },
  { id: 'audio', label: 'Audio Console', shortLabel: 'MIC', icon: <Mic size={18} strokeWidth={2} /> },
  { id: 'layers', label: 'Scoreboard & Layers', shortLabel: 'DECK', icon: <Layers size={18} strokeWidth={2} /> },
  { id: 'adjust', label: 'Brand & Overlays', shortLabel: 'BRAND', icon: <SlidersHorizontal size={18} strokeWidth={2} /> },
];

export const CourtDockCapsule: React.FC<CourtDockCapsuleProps> = ({
  orientation,
  activeTab,
  onSelectTab,
}) => {
  const isHorizontal = orientation === 'horizontal';

  const dockContent = (
    <>
      <div
        className={`pointer-events-auto rounded-2xl bg-[#16100c]/90 backdrop-blur-2xl border border-[#3a2818] shadow-[0_12px_36px_rgba(0,0,0,0.65)] flex items-center ${
          isHorizontal ? 'h-[58px] px-1.5 gap-1' : 'w-12 py-1.5 flex-col gap-1'
        }`}
      >
        {DOCK_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`pointer-events-auto touch-manipulation ${
                isHorizontal ? 'min-w-[54px] h-[46px] px-2 flex-col gap-0.5' : 'w-10 h-11 min-h-[44px]'
              } rounded-xl flex items-center justify-center transition active:scale-95 ${
                isActive
                  ? 'bg-[#e8430a]/22 border border-[#ff6b1a]/50 text-[#ff6b1a] shadow-inner'
                  : 'border border-transparent text-[#d6cbbd]/85 hover:text-white hover:bg-white/[0.06]'
              }`}
              title={item.label}
              aria-label={item.label}
            >
              {item.icon}
              {isHorizontal && (
                <span className="text-[9px] font-black uppercase tracking-wider leading-none">
                  {item.shortLabel}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => onSelectTab('scenes')}
        className={`pointer-events-auto touch-manipulation ${
          isHorizontal ? 'min-w-[58px] h-[58px] flex-col gap-0.5 px-2' : 'w-12 h-12 min-h-[44px]'
        } rounded-2xl backdrop-blur-2xl border shadow-[0_12px_36px_rgba(0,0,0,0.65)] flex items-center justify-center transition active:scale-95 ${
          activeTab === 'scenes'
            ? 'bg-[#e8430a]/28 border-[#fbbf24]/70 text-[#fbbf24]'
            : 'bg-[#16100c]/90 hover:bg-[#231912] border-[#3a2818] text-[#f2ede8]'
        }`}
        title="Court Scenes Deck"
        aria-label="Court Scenes Deck"
      >
        <LayoutGrid size={19} strokeWidth={2} />
        {isHorizontal && (
          <span className="text-[8.5px] font-black uppercase tracking-wider leading-none">
            SCENES
          </span>
        )}
      </button>
    </>
  );

  if (isHorizontal) {
    return (
      <div
        className="fixed inset-x-0 z-40 flex items-center justify-center gap-2.5 pointer-events-none select-none px-2"
        style={{
          bottom: 'calc(0.65rem + env(safe-area-inset-bottom))',
        }}
      >
        {dockContent}
      </div>
    );
  }

  return (
    <div
      className="fixed top-1/2 -translate-y-1/2 z-40 flex flex-col items-center gap-2.5 pointer-events-none select-none"
      style={{
        left: 'calc(0.6rem + env(safe-area-inset-left))',
      }}
    >
      {dockContent}
    </div>
  );
};

interface CourtSettingsPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  assignedCourt: string;
  courtOptions: string[];
  isScoreboardConnected: boolean;
  scoreboardSyncUser?: string;
  destinations: StreamDestinations;
  recordingState: RecordingState;
  onToggleFullscreen: () => void;
  onOpenScenesGallery: () => void;
  onOpenBrandPanel: () => void;
  onTriggerInstantReplay: () => void;
  onOpenPlatforms: () => void;
  onUpdateAssignedCourt: (court: string) => void;
  onOpenGuestInvite: () => void;
  onDownloadRecording: () => void;
  onOpenSettingsModal: () => void;
  onOpenAuthModal: () => void;
  onSignOut: () => void;
}

export const CourtSettingsPopover: React.FC<CourtSettingsPopoverProps> = ({
  isOpen,
  onClose,
  user,
  assignedCourt,
  courtOptions,
  isScoreboardConnected,
  scoreboardSyncUser,
  destinations,
  recordingState,
  onToggleFullscreen,
  onOpenScenesGallery,
  onOpenBrandPanel,
  onTriggerInstantReplay,
  onOpenPlatforms,
  onUpdateAssignedCourt,
  onOpenGuestInvite,
  onDownloadRecording,
  onOpenSettingsModal,
  onOpenAuthModal,
  onSignOut,
}) => {
  if (!isOpen) return null;

  const hasPlatform = Boolean(
    destinations.facebook.pageName || destinations.facebook.enabled || destinations.youtube.streamKey
  );
  const shortCourt = assignedCourt.split('—')[0].trim();

  const rowCls =
    'w-full min-h-[44px] px-4 py-2.5 flex items-center gap-3 text-[13px] font-medium text-[#f2ede8] hover:bg-[#e8430a]/15 active:bg-[#e8430a]/25 touch-manipulation transition text-left cursor-pointer';

  const cycleCourt = () => {
    const idx = courtOptions.indexOf(assignedCourt);
    const next = courtOptions[(idx + 1) % courtOptions.length] || courtOptions[0];
    onUpdateAssignedCourt(next);
  };

  return (
    <>
      <div className="fixed inset-0 z-[45]" onClick={onClose} />
      <div
        className="fixed z-50 w-[264px] max-h-[calc(100dvh-5.5rem)] overflow-y-auto no-scrollbar rounded-2xl bg-[#140f0b]/95 backdrop-blur-2xl border border-[#3a2818] shadow-[0_24px_64px_rgba(0,0,0,0.85)] py-1.5 text-[#f2ede8] select-none"
        style={{
          top: 'calc(4rem + env(safe-area-inset-top))',
          right: 'calc(0.75rem + env(safe-area-inset-right))',
        }}
      >
        {/* Hoop Culture Brand Header */}
        <div className="px-4 py-2.5 flex items-center gap-2.5 border-b border-[#2a1e15] mb-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/hoop-culture-logo2.png" alt="Hoop Culture" className="w-7 h-7 object-contain shrink-0" />
          <div className="min-w-0">
            <div className="text-[11px] font-black uppercase tracking-[0.14em] text-[#ff6b1a] truncate">
              Hoop Culture Studio
            </div>
            <div className="text-[10px] font-medium text-[#d6cbbd]/65 truncate">{shortCourt}</div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            onToggleFullscreen();
            onClose();
          }}
          className={rowCls}
        >
          <Maximize2 size={16} className="text-[#fbbf24] shrink-0" />
          <span>Theater / Full Screen</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenScenesGallery();
            onClose();
          }}
          className={rowCls}
        >
          <LayoutGrid size={16} className="text-[#d6cbbd] shrink-0" />
          <span>Court Scenes Deck</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenBrandPanel();
            onClose();
          }}
          className={rowCls}
        >
          <Palette size={16} className="text-[#d6cbbd] shrink-0" />
          <span>Brand &amp; Watermark</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onTriggerInstantReplay();
            onClose();
          }}
          className={rowCls}
        >
          <Zap size={16} className="text-[#fbbf24] shrink-0" />
          <span>10s Slow-Mo Replay</span>
        </button>

        <div className="my-1 border-t border-[#2a1e15]" />

        <button
          type="button"
          onClick={() => {
            onOpenPlatforms();
            onClose();
          }}
          className={rowCls}
        >
          <Cloud size={16} className="text-sky-300 shrink-0" />
          <span className="flex-1">Broadcast Platforms</span>
          <span className={`w-2.5 h-2.5 rounded-full ${hasPlatform ? 'bg-emerald-400' : 'bg-[#fbbf24]'}`} />
        </button>

        <button type="button" onClick={cycleCourt} className={rowCls}>
          <MapPin size={16} className="text-[#ff6b1a] shrink-0" />
          <span className="flex-1 truncate">Court: {shortCourt}</span>
          <Check size={14} className="text-[#fbbf24]/80 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenSettingsModal();
            onClose();
          }}
          className={rowCls}
        >
          <Activity size={16} className={isScoreboardConnected ? 'text-emerald-400 shrink-0' : 'text-[#fbbf24] shrink-0'} />
          <span className="flex-1 truncate">
            {isScoreboardConnected
              ? scoreboardSyncUser
                ? scoreboardSyncUser.split('@')[0]
                : 'Scoreboard Synced'
              : 'Pair Scoreboard'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenGuestInvite();
            onClose();
          }}
          className={rowCls}
        >
          <UserPlus size={16} className="text-[#d6cbbd] shrink-0" />
          <span>Invite Commentator</span>
        </button>

        {!recordingState.isRecording && recordingState.recordedBytes > 0 && (
          <button
            type="button"
            onClick={() => {
              onDownloadRecording();
              onClose();
            }}
            className={`${rowCls} text-emerald-300`}
          >
            <Download size={16} className="shrink-0" />
            <span>Save MP4 Recording</span>
          </button>
        )}

        <div className="my-1 border-t border-[#2a1e15]" />

        <a
          href="https://engine.hoopculture.ca"
          target="_blank"
          rel="noopener noreferrer"
          className={rowCls}
        >
          <ExternalLink size={15} className="text-[#d6cbbd]/70 shrink-0" />
          <span>Commissioner Engine</span>
        </a>

        <a
          href={`https://scoreboard.hoopculture.ca/control${scoreboardSyncUser ? `?user=${encodeURIComponent(scoreboardSyncUser)}` : ''}`}
          target="_blank"
          rel="noopener noreferrer"
          className={rowCls}
        >
          <ExternalLink size={15} className="text-[#d6cbbd]/70 shrink-0" />
          <span>Scoreboard Control</span>
        </a>

        <div className="my-1 border-t border-[#2a1e15]" />

        {user ? (
          <button
            type="button"
            onClick={() => {
              onSignOut();
              onClose();
            }}
            className={`${rowCls} text-rose-300`}
          >
            <LogOut size={16} className="shrink-0" />
            <div className="min-w-0 flex-1">
              <div>Sign Out</div>
              <div className="text-[10px] font-mono text-[#d6cbbd]/50 truncate">{user.email}</div>
            </div>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              onOpenAuthModal();
              onClose();
            }}
            className={rowCls}
          >
            <LogIn size={16} className="text-[#ff6b1a] shrink-0" />
            <span>Sign In</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            onOpenSettingsModal();
            onClose();
          }}
          className={rowCls}
        >
          <Settings size={16} className="text-[#d6cbbd] shrink-0" />
          <span>Studio Settings</span>
        </button>
      </div>
    </>
  );
};
