'use client';

import React from 'react';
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
  Check,
  MapPin,
  Activity,
  Maximize2,
  LayoutGrid,
  Cloud,
  UserPlus,
  Download,
  ExternalLink,
  LogIn,
  LogOut,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { RecordingState } from '@/services/recorder';
import { StreamDestinations } from '@/types/streamlabs';

export type StudioPanelTab = 'camera' | 'audio' | 'layers' | 'brand' | 'scenes';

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
    'w-full min-h-[42px] px-3.5 py-2 flex items-center gap-3 text-[12.5px] font-semibold text-[#f2ede8] hover:bg-[#e8430a]/15 active:bg-[#e8430a]/25 touch-manipulation transition text-left cursor-pointer';

  const sectionCls =
    'px-3.5 pt-2.5 pb-1 text-[9.5px] font-black uppercase tracking-[0.18em] text-[#fbbf24]/75 font-condensed';

  const cycleCourt = () => {
    const idx = courtOptions.indexOf(assignedCourt);
    const next = courtOptions[(idx + 1) % courtOptions.length] || courtOptions[0];
    onUpdateAssignedCourt(next);
  };

  return (
    <>
      <div className="fixed inset-0 z-[45] bg-black/25" onClick={onClose} />
      <div
        className="fixed z-50 w-[272px] max-h-[calc(100dvh-5.25rem)] overflow-y-auto no-scrollbar rounded-xl bg-[#110c09]/98 backdrop-blur-xl border border-[#e8430a]/40 border-t-[3px] border-t-[#e8430a] shadow-[0_24px_64px_rgba(0,0,0,0.9)] pb-1.5 text-[#f2ede8] select-none"
        style={{
          top: 'calc(3.65rem + env(safe-area-inset-top))',
          right: 'calc(0.65rem + env(safe-area-inset-right))',
        }}
      >
        {/* Hoop Culture Studio Header */}
        <div className="px-3.5 py-2.5 flex items-center gap-2.5 bg-[#18110c] border-b border-[#2c2018]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/hc-live-app-icon.png"
            alt="Hoop Culture Live"
            className="w-9 h-9 rounded-lg object-contain shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="font-condensed text-[14px] font-black uppercase tracking-wider text-white leading-none">
              Hoop Culture <span className="text-[#ff6b1a]">Live</span>
            </div>
            <div className="text-[10px] font-mono text-[#fbbf24]/85 mt-0.5 truncate">{shortCourt}</div>
          </div>
        </div>

        <div className={sectionCls}>Production</div>
        <button
          type="button"
          onClick={() => {
            onToggleFullscreen();
            onClose();
          }}
          className={rowCls}
        >
          <Maximize2 size={15} className="text-[#fbbf24] shrink-0" />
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
          <LayoutGrid size={15} className="text-[#d6cbbd] shrink-0" />
          <span>Scenes &amp; Layers Rack</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenBrandPanel();
            onClose();
          }}
          className={rowCls}
        >
          <Palette size={15} className="text-[#d6cbbd] shrink-0" />
          <span>Brand Kit &amp; Graphics</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onTriggerInstantReplay();
            onClose();
          }}
          className={rowCls}
        >
          <Zap size={15} className="text-[#fbbf24] shrink-0" />
          <span>10s Slow-Mo Replay</span>
        </button>

        <div className={sectionCls}>Destinations &amp; Court</div>
        <button
          type="button"
          onClick={() => {
            onOpenPlatforms();
            onClose();
          }}
          className={rowCls}
        >
          <Cloud size={15} className="text-sky-300 shrink-0" />
          <span className="flex-1">Broadcast Platforms</span>
          <span className={`w-2 h-2 rounded-sm ${hasPlatform ? 'bg-emerald-400' : 'bg-[#fbbf24]'}`} />
        </button>

        <button type="button" onClick={cycleCourt} className={rowCls}>
          <MapPin size={15} className="text-[#ff6b1a] shrink-0" />
          <span className="flex-1 truncate">Court: {shortCourt}</span>
          <Check size={14} className="text-[#fbbf24] shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenSettingsModal();
            onClose();
          }}
          className={rowCls}
        >
          <Activity size={15} className={isScoreboardConnected ? 'text-emerald-400 shrink-0' : 'text-[#fbbf24] shrink-0'} />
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
          <UserPlus size={15} className="text-[#d6cbbd] shrink-0" />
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
            <Download size={15} className="shrink-0" />
            <span>Save MP4 Recording</span>
          </button>
        )}

        <div className={sectionCls}>Hoop Culture Suite</div>
        <a
          href="https://engine.hoopculture.ca"
          target="_blank"
          rel="noopener noreferrer"
          className={rowCls}
        >
          <ExternalLink size={14} className="text-[#d6cbbd]/70 shrink-0" />
          <span>Commissioner Engine</span>
        </a>

        <a
          href={`https://scoreboard.hoopculture.ca/control${scoreboardSyncUser ? `?user=${encodeURIComponent(scoreboardSyncUser)}` : ''}`}
          target="_blank"
          rel="noopener noreferrer"
          className={rowCls}
        >
          <ExternalLink size={14} className="text-[#d6cbbd]/70 shrink-0" />
          <span>Scoreboard Control</span>
        </a>

        <div className="my-1 border-t border-[#2c2018]" />

        {user ? (
          <button
            type="button"
            onClick={() => {
              onSignOut();
              onClose();
            }}
            className={`${rowCls} text-rose-300`}
          >
            <LogOut size={15} className="shrink-0" />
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
            <LogIn size={15} className="text-[#ff6b1a] shrink-0" />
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
          <Settings size={15} className="text-[#d6cbbd] shrink-0" />
          <span>Studio Settings</span>
        </button>
      </div>
    </>
  );
};

// Re-export icons helper unused notice avoided
export { Video, Mic, Layers, Tv, Radio, Plus, PanelRight, ArrowLeftRight };
