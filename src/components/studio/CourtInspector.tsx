'use client';

import React, { useRef, useState } from 'react';
import {
  Camera,
  Monitor,
  ChevronsUpDown,
  Plus,
  Trash2,
  Copy,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  ArrowUp,
  ArrowDown,
  Settings2,
  ExternalLink,
  Upload,
  Zap,
  Download,
  Send,
  Globe,
  Film,
  Image as ImageIcon,
  Type,
  Square,
  Tv,
  Volume2,
  VolumeX,
  RefreshCw,
  SwitchCamera,
  Grid,
  FlipHorizontal,
  Flashlight,
  Users,
  UserPlus,
  UserMinus,
  Headphones,
} from 'lucide-react';
import {
  ActiveScoreboardStyle,
  LeaguePackId,
  LeagueTemplateVariant,
  Scene,
  SourceType,
  TransitionType,
} from '@/types/broadcast';
import {
  LEAGUE_PACKS,
  LEAGUE_PACK_LIST,
  SCOREBOARD_STYLES,
  getSceneLeagueTemplate,
} from '@/services/leagueTemplates';
import {
  BrandKit,
  ChatMessage,
  NewsTickerConfig,
  StreamlabsBanner,
} from '@/types/streamlabs';
import { ProCameraCapabilities, ProCameraSettings } from '@/components/studio/PreviewStage';
import { RecordingState } from '@/services/recorder';
import { resolveScoreboardSessionUser } from '@/services/scoreboardSync';
import { StudioPanelTab } from '@/components/studio/CourtGlassControls';
import {
  GuestConnectionState,
  GuestDisplayMode,
  GuestParticipantInfo,
} from '@/services/guestRtc';

const DEFAULT_HOOP_CULTURE_LOGO = '/hc-live-app-icon.png';

function normalizeBrandLogoUrl(url?: string): string {
  const raw = (url || '').trim();
  if (!raw) return '';
  const pathOnly = raw.split('?')[0].toLowerCase();
  if (pathOnly === '/icon.svg' || pathOnly === 'icon.svg' || pathOnly.startsWith('/ezlive')) {
    return DEFAULT_HOOP_CULTURE_LOGO;
  }
  return raw;
}

export function getShortSceneLabel(name: string, id: string): string {
  if (/^\d+\.\s+/.test(name)) return name.replace(/^\d+\.\s+/, '').trim();
  if (name.includes('Stadium') || name.includes('Scripps') || id.includes('scripps')) return 'Stadium Pill';
  if (name.includes('Scorebug 2') || id.includes('nba2')) return 'Scorebug 2';
  if (name.includes('Lower Third')) return 'Lower Third';
  if (name.includes('Classic')) return 'Classic NBA';
  if (name.includes('NBC')) return 'NBC Pro';
  if (name.includes('Court') || name.includes('Camera')) return 'Court Only';
  if (name.includes('—')) return name.split('—')[1].trim().replace(/Overlay/gi, '').trim();
  return name;
}

export function getSceneVariant(name: string, id: string): 'scripps' | 'nba2' | 'fullscreen' | 'nbc' | 'classic' | 'court' | 'custom' {
  const hay = `${name} ${id}`.toLowerCase();
  if (hay.includes('scripps') || hay.includes('stadium') || hay.includes('pill')) return 'scripps';
  if (hay.includes('nba2') || hay.includes('scorebug 2') || hay.includes('nbaoverlay2')) return 'nba2';
  if (hay.includes('fullscreen') || hay.includes('lower third')) return 'fullscreen';
  if (hay.includes('nbc')) return 'nbc';
  if (hay.includes('classic') || hay.includes('nbaoverlay')) return 'classic';
  if (hay.includes('court') || hay.includes('camera')) return 'court';
  return 'custom';
}

const SOURCE_TYPES: { type: SourceType; label: string; icon: React.ReactNode }[] = [
  { type: 'camera', label: 'Camera Feed', icon: <Camera size={14} className="text-emerald-400" /> },
  { type: 'browser_url', label: 'Browser Overlay', icon: <Globe size={14} className="text-sky-400" /> },
  { type: 'scoreboard', label: 'Scoreboard HUD', icon: <Tv size={14} className="text-[#ff6b1a]" /> },
  { type: 'video_media', label: 'Video / MP4', icon: <Film size={14} className="text-[#fbbf24]" /> },
  { type: 'image', label: 'Image / Logo', icon: <ImageIcon size={14} className="text-pink-400" /> },
  { type: 'text', label: 'Text / Banner', icon: <Type size={14} className="text-amber-300" /> },
  { type: 'color_solid', label: 'Color Plate', icon: <Square size={14} className="text-slate-300" /> },
];

const MiniScoreboardGlyph: React.FC<{
  styleId: ActiveScoreboardStyle;
  shiftedForPip?: 'large' | 'small' | null;
}> = ({ styleId, shiftedForPip = null }) => {
  if (styleId === 'none') return null;
  const posClass =
    shiftedForPip === 'large'
      ? 'bottom-1.5 left-1.5 w-[56%] origin-bottom-left'
      : shiftedForPip === 'small'
        ? 'bottom-1.5 left-1.5 w-[66%] origin-bottom-left'
        : 'bottom-1.5 left-1/2 -translate-x-1/2 w-[78%]';

  if (styleId === 'scripps') {
    return (
      <div className={`absolute ${posClass} h-3 rounded-full bg-black/85 border border-[#fbbf24]/30 flex items-center overflow-hidden shadow`}>
        <div className="h-full w-[38%] bg-gradient-to-r from-[#b91c1c] to-[#7f1d1d]" />
        <div className="h-full w-[24%] bg-white/95 rounded-full flex items-center justify-center">
          <span className="w-1 h-1 rounded-full bg-[#e8430a]" />
        </div>
        <div className="h-full w-[38%] bg-gradient-to-l from-[#1d4ed8] to-[#1e3a8a]" />
      </div>
    );
  }
  if (styleId === 'nbaoverlay2') {
    return (
      <div className={`absolute ${posClass} flex items-center ${shiftedForPip ? 'justify-start' : 'justify-center'} gap-0.5`}>
        <span className="w-4.5 h-2.5 rounded-[2px] bg-[#b91c1c]" />
        <span className="w-4.5 h-2.5 rounded-[2px] bg-[#1d4ed8]" />
        <span className="w-4 h-2.5 rounded-[2px] bg-black/90 border border-[#fbbf24]/40" />
      </div>
    );
  }
  if (styleId === 'fullscreen') {
    const barPos =
      shiftedForPip === 'large'
        ? 'bottom-0 left-0 w-[64%]'
        : shiftedForPip === 'small'
          ? 'bottom-0 left-0 w-[74%]'
          : 'bottom-0 inset-x-0';
    return (
      <div className={`absolute ${barPos} h-2.5 bg-gradient-to-r from-[#1e293b] via-[#0f172a] to-[#1e293b] border-t border-[#e8430a]/80 flex items-center justify-center gap-1`}>
        <span className="w-3 h-1 rounded-full bg-[#b91c1c]" />
        <span className="w-4 h-1 rounded-full bg-[#fbbf24]/90" />
        <span className="w-3 h-1 rounded-full bg-[#2563eb]" />
      </div>
    );
  }
  if (styleId === 'nbc') {
    return (
      <div className={`absolute ${posClass} h-2.5 rounded-[2px] bg-black/90 border-t border-[#fbbf24] flex items-center justify-between px-1`}>
        <span className="w-3 h-1 rounded-full bg-white/80" />
        <span className="w-1.5 h-1 rounded-full bg-[#fbbf24]" />
        <span className="w-3 h-1 rounded-full bg-white/80" />
      </div>
    );
  }
  return (
    <div className={`absolute ${posClass} h-2.5 rounded-[2px] bg-black/90 border border-white/25 flex items-center gap-0.5 px-0.5`}>
      <span className="flex-1 h-1.5 rounded-[1px] bg-[#dc2626]/90" />
      <span className="w-2.5 h-1.5 rounded-[1px] bg-white/85" />
      <span className="flex-1 h-1.5 rounded-[1px] bg-[#2563eb]/90" />
    </div>
  );
};

export const ScenePreviewGlyph: React.FC<{
  variant: ReturnType<typeof getSceneVariant>;
  count: number;
  leagueId?: LeaguePackId;
  templateVariant?: LeagueTemplateVariant;
  scoreboardStyle?: ActiveScoreboardStyle;
}> = ({ variant, count, leagueId, templateVariant, scoreboardStyle = 'scripps' }) => {
  const leagueShort = leagueId ? LEAGUE_PACKS[leagueId]?.short || 'HC' : 'HC';

  if (templateVariant === 'intro') {
    return (
      <div className="absolute inset-0 bg-gradient-to-br from-[#2d1409] via-[#170c07] to-[#080605] overflow-hidden flex items-center justify-center">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_48%,rgba(232,67,10,0.34)_0%,rgba(251,191,36,0.08)_40%,transparent_72%)]" />
        <div className="relative flex flex-col items-center gap-1">
          <span className="px-2 py-0.5 rounded-full bg-[#e8430a]/25 border border-[#ff6b1a]/80 shadow-[0_0_12px_rgba(232,67,10,0.55)] font-mono text-[8px] font-black uppercase tracking-[0.18em] text-[#fbbf24]">
            {leagueShort}
          </span>
          <span className="w-10 h-1 rounded-full bg-gradient-to-r from-transparent via-[#ff6b1a] to-transparent" />
        </div>
      </div>
    );
  }

  if (templateVariant === 'intermission') {
    return (
      <div className="absolute inset-0 bg-gradient-to-b from-[#20140e] via-[#120c09] to-[#080605] overflow-hidden">
        <div className="absolute top-0 inset-x-0 h-2.5 bg-gradient-to-r from-[#e8430a]/90 via-[#1b140f] to-[#1b140f] border-b border-[#fbbf24]/35 flex items-center px-1.5">
          <span className="font-mono text-[5.5px] font-black tracking-wider text-white/90">{leagueShort}</span>
        </div>
        <div className="absolute left-1.5 top-4 bottom-2 w-[57%] rounded-[3px] border border-[#ff6b1a]/55 bg-[#0a0807]/85 flex items-center justify-center">
          <div className="w-5 h-5 rounded-full border border-[#fbbf24]/20" />
        </div>
        <div className="absolute right-1.5 top-4 bottom-2 w-[31%] rounded-[3px] bg-[#1b130f]/95 border border-[#fbbf24]/20 p-1 flex flex-col justify-center gap-1">
          <span className="w-full h-1 rounded-full bg-[#fbbf24]/70" />
          <span className="w-4/5 h-1 rounded-full bg-white/30" />
          <span className="w-full h-1 rounded-full bg-[#e8430a]/60" />
          <span className="w-3/5 h-1 rounded-full bg-white/25" />
        </div>
      </div>
    );
  }

  if (templateVariant === 'interview') {
    return (
      <div className="absolute inset-0 bg-gradient-to-b from-[#231915] via-[#17110e] to-[#0a0807] overflow-hidden">
        {/* Top-left live bug pill */}
        <div className="absolute top-1.5 left-1.5 px-1.5 py-[2px] rounded-full bg-black/80 border border-[#e8430a]/60 flex items-center gap-1">
          <span className="w-1 h-1 rounded-full bg-rose-500" />
          <span className="font-mono text-[5.5px] font-black tracking-wider text-white/90">{leagueShort}</span>
        </div>
        {/* Top-right mini score pill */}
        <div className="absolute top-1.5 right-1.5 px-1.5 py-[2px] rounded-full bg-black/80 border border-[#fbbf24]/50 flex items-center gap-0.5">
          <span className="w-1 h-1 rounded-full bg-[#c8102e]" />
          <span className="w-3 h-[2px] rounded-full bg-white/80" />
          <span className="w-1 h-1 rounded-full bg-[#fbbf24]" />
        </div>
        {/* Subtle front-cam portrait silhouette */}
        <div className="absolute inset-0 flex items-center justify-center pb-2">
          <div className="flex flex-col items-center gap-0.5 opacity-60">
            <span className="w-3.5 h-3.5 rounded-full bg-[#fbbf24]/30 border border-[#fbbf24]/50" />
            <span className="w-7 h-3 rounded-t-full bg-[#e8430a]/25 border-t border-x border-[#ff6b1a]/45" />
          </div>
        </div>
        {/* Bottom Fire-Orange interview lower-third */}
        <div className="absolute bottom-1.5 inset-x-1.5 h-3 rounded-[3px] bg-black/90 border border-[#fbbf24]/45 border-l-2 border-l-[#e8430a] px-1 flex flex-col justify-center gap-[2px]">
          <span className="w-2/5 h-[2px] rounded-full bg-[#fbbf24]/85" />
          <span className="w-3/4 h-[2px] rounded-full bg-white/85" />
        </div>
      </div>
    );
  }

  if (templateVariant === 'live_nocam' || templateVariant === 'live_pip' || templateVariant === 'live_pip_small') {
    const pipSize = templateVariant === 'live_pip' ? 'large' : templateVariant === 'live_pip_small' ? 'small' : null;
    return (
      <div className="absolute inset-0 bg-gradient-to-b from-[#241a13] via-[#17110d] to-[#0c0907] overflow-hidden">
        <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-[#fbbf24]/[0.09]" />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full border border-[#fbbf24]/[0.12]" />
        {/* Top-left live bug pill */}
        <div className="absolute top-1.5 left-1.5 px-1.5 py-[2px] rounded-full bg-black/80 border border-[#e8430a]/55 flex items-center gap-1">
          <span className="w-1 h-1 rounded-full bg-rose-500" />
          <span className="font-mono text-[5.5px] font-black tracking-wider text-white/90">{leagueShort}</span>
        </div>
        {/* Bottom-right PiP camera frame */}
        {pipSize === 'large' && (
          <div className="absolute right-1.5 bottom-1.5 w-[33%] aspect-video rounded-[3px] bg-[#1a130e]/95 border border-[#fbbf24] shadow-[0_0_10px_rgba(251,191,36,0.45)] flex items-center justify-center">
            <span className="w-2.5 h-2.5 rounded-full bg-[#fbbf24]/25 border border-[#fbbf24]/70" />
          </div>
        )}
        {pipSize === 'small' && (
          <div className="absolute right-1.5 bottom-1.5 w-[23%] aspect-video rounded-[3px] bg-[#1a130e]/95 border border-[#fbbf24] shadow-[0_0_8px_rgba(251,191,36,0.4)] flex items-center justify-center">
            <span className="w-1.5 h-1.5 rounded-full bg-[#fbbf24]/30 border border-[#fbbf24]/70" />
          </div>
        )}
        <MiniScoreboardGlyph styleId={scoreboardStyle} shiftedForPip={pipSize} />
      </div>
    );
  }

  return (
    <div className="absolute inset-0 bg-gradient-to-b from-[#241a13] via-[#17110d] to-[#0c0907] overflow-hidden">
      <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-[#fbbf24]/[0.09]" />
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full border border-[#fbbf24]/[0.12]" />
      {variant === 'scripps' && (
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 w-[78%] h-3.5 rounded-full bg-black/85 border border-[#fbbf24]/25 flex items-center overflow-hidden">
          <div className="h-full w-[38%] bg-gradient-to-r from-[#b91c1c] to-[#7f1d1d]" />
          <div className="h-full w-[24%] bg-white/95 rounded-full flex items-center justify-center">
            <span className="w-1.5 h-1.5 rounded-full bg-[#e8430a]" />
          </div>
          <div className="h-full w-[38%] bg-gradient-to-l from-[#1d4ed8] to-[#1e3a8a]" />
        </div>
      )}
      {variant === 'nba2' && (
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-0.5">
          <span className="w-6 h-3 rounded-sm bg-[#b91c1c]" />
          <span className="w-6 h-3 rounded-sm bg-[#1d4ed8]" />
          <span className="w-5 h-3 rounded-sm bg-black/85 border border-[#fbbf24]/30" />
        </div>
      )}
      {variant === 'fullscreen' && (
        <div className="absolute bottom-0 inset-x-0 h-3.5 bg-gradient-to-r from-[#1e293b] via-[#0f172a] to-[#1e293b] border-t border-[#e8430a]/70 flex items-center justify-center gap-1">
          <span className="w-3.5 h-1 rounded-full bg-[#b91c1c]" />
          <span className="w-5 h-1 rounded-full bg-[#fbbf24]/80" />
          <span className="w-3.5 h-1 rounded-full bg-[#2563eb]" />
        </div>
      )}
      {variant === 'nbc' && (
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 w-[72%] h-3 rounded-sm bg-black/85 border-t border-[#fbbf24]/90 flex items-center justify-between px-1.5">
          <span className="w-4 h-1 rounded-full bg-white/75" />
          <span className="w-2 h-1 rounded-full bg-[#fbbf24]" />
          <span className="w-4 h-1 rounded-full bg-white/75" />
        </div>
      )}
      {variant === 'classic' && (
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 w-[82%] h-3 rounded-sm bg-black/85 border border-white/20 flex items-center gap-0.5 px-1">
          <span className="flex-1 h-1.5 rounded-[1px] bg-[#dc2626]/90" />
          <span className="w-3 h-1.5 rounded-[1px] bg-white/85" />
          <span className="flex-1 h-1.5 rounded-[1px] bg-[#2563eb]/90" />
        </div>
      )}
      {variant === 'court' && (
        <>
          <div className="absolute top-2 left-2 w-2.5 h-2.5 border-t border-l border-[#ff6b1a]/45" />
          <div className="absolute top-2 right-2 w-2.5 h-2.5 border-t border-r border-[#ff6b1a]/45" />
          <div className="absolute bottom-2 left-2 w-2.5 h-2.5 border-b border-l border-[#ff6b1a]/45" />
          <div className="absolute bottom-2 right-2 w-2.5 h-2.5 border-b border-r border-[#ff6b1a]/45" />
        </>
      )}
      {variant === 'custom' && (
        <div className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/75 border border-[#ff6b1a]/30 text-[9px] font-mono text-[#fbbf24]">
          {count}L
        </div>
      )}
    </div>
  );
};

/* Reusable Hardware Rack Module Container */
const RackModule: React.FC<{ title: string; rightSlot?: React.ReactNode; children: React.ReactNode }> = ({
  title,
  rightSlot,
  children,
}) => (
  <section className="rounded-lg bg-[#16100c] border border-[#2c2018] overflow-hidden">
    <div className="px-3 py-1.5 bg-[#1b140f] border-b border-[#2a1e16] flex items-center justify-between gap-2">
      <h3 className="font-condensed text-[11px] font-black uppercase tracking-[0.15em] text-[#fbbf24]">
        {title}
      </h3>
      {rightSlot}
    </div>
    <div className="p-2.5 space-y-2.5">{children}</div>
  </section>
);

/* Zero-re-render DOM-ref-driven RMS Audio Level Bar */
const LiveStreamMeterBar: React.FC<{
  stream?: MediaStream | null;
  muted?: boolean;
  label: string;
  heightClass?: string;
}> = ({ stream, muted = false, label, heightClass = 'h-2' }) => {
  const barRef = useRef<HTMLDivElement | null>(null);
  const pctRef = useRef<HTMLSpanElement | null>(null);
  const labelRef = useRef<HTMLSpanElement | null>(null);
  const hasLiveAudio = Boolean(stream?.getAudioTracks().some((t) => t.readyState === 'live'));

  React.useEffect(() => {
    const setVisual = (pct: number) => {
      if (barRef.current) {
        barRef.current.style.width = `${pct}%`;
        barRef.current.style.background =
          pct > 82 ? '#f43f5e' : pct > 55 ? '#fbbf24' : '#34d399';
      }
      if (pctRef.current) {
        pctRef.current.textContent = `${pct}%`;
      }
    };

    if (!stream || !hasLiveAudio || muted) {
      setVisual(0);
      return;
    }

    let ctx: AudioContext | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    let unlock: (() => void) | null = null;

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AudioCtx();
      ctx.resume().catch(() => {});

      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const samples = new Uint8Array(analyser.fftSize);

      unlock = () => {
        if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
      };
      window.addEventListener('pointerdown', unlock, { passive: true });

      timer = setInterval(() => {
        if (!ctx || ctx.state !== 'running') return;
        analyser.getByteTimeDomainData(samples);
        let sumSq = 0;
        for (let i = 0; i < samples.length; i++) {
          const norm = (samples[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / samples.length);
        const pct = Math.min(100, Math.round(rms * 340));
        setVisual(pct);
      }, 100);
    } catch {}

    return () => {
      if (timer) clearInterval(timer);
      if (unlock) window.removeEventListener('pointerdown', unlock);
      if (ctx && ctx.state !== 'closed') ctx.close().catch(() => {});
    };
  }, [stream, hasLiveAudio, muted]);

  return (
    <div className="px-2 py-1.5 rounded-lg bg-[#0b0806] border border-[#2c2018] flex items-center gap-2">
      <span
        ref={labelRef}
        className={`text-[9px] font-mono font-black uppercase shrink-0 ${
          !hasLiveAudio
            ? 'text-rose-400'
            : muted
              ? 'text-[#d6cbbd]/45'
              : 'text-emerald-400'
        }`}
      >
        {!hasLiveAudio ? 'NO AUDIO' : muted ? 'MUTED' : label}
      </span>
      <div className={`flex-1 ${heightClass} rounded-full bg-[#231912] overflow-hidden`}>
        <div
          ref={barRef}
          className="h-full rounded-full transition-[width] duration-75"
          style={{ width: '0%', background: '#34d399' }}
        />
      </div>
      <span ref={pctRef} className="text-[9px] font-mono text-[#d6cbbd]/60 w-7 text-right shrink-0">
        0%
      </span>
    </div>
  );
};

/* Original Hoop Culture 16-Segment Broadcast LED VU Console (Zero-Re-Render DOM Ref Updates) */
const LED_SEGMENTS = 16;

interface CourtAudioVuConsoleProps {
  level?: number;
  stream?: MediaStream | null;
  volume: number;
  muted: boolean;
  onChangeVolume: (next: number) => void;
  onToggleMute: () => void;
}

const CourtAudioVuConsole: React.FC<CourtAudioVuConsoleProps> = ({
  stream,
  volume,
  muted,
  onChangeVolume,
  onToggleMute,
}) => {
  const segRefs = useRef<Array<HTMLDivElement | null>>([]);
  const statusRef = useRef<HTMLDivElement | null>(null);
  const volumeRef = useRef(volume);
  const mutedRef = useRef(muted);
  React.useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);
  React.useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  const paintSegments = (activeCount: number) => {
    for (let i = 0; i < LED_SEGMENTS; i++) {
      const el = segRefs.current[i];
      if (!el) continue;
      if (i >= activeCount) {
        el.style.backgroundColor = '#2a2019';
        el.style.boxShadow = 'none';
      } else if (i >= 13) {
        el.style.backgroundColor = '#f43f5e';
        el.style.boxShadow = '0 0 6px rgba(244,63,94,0.65)';
      } else if (i >= 10) {
        el.style.backgroundColor = '#e8430a';
        el.style.boxShadow = '0 0 6px rgba(232,67,10,0.6)';
      } else if (i >= 7) {
        el.style.backgroundColor = '#fbbf24';
        el.style.boxShadow = '0 0 5px rgba(251,191,36,0.5)';
      } else {
        el.style.backgroundColor = '#34d399';
        el.style.boxShadow = '0 0 5px rgba(52,211,153,0.45)';
      }
    }
  };

  React.useEffect(() => {
    const hasLive = Boolean(stream?.getAudioTracks().some((t) => t.readyState === 'live'));
    if (!stream || !hasLive) {
      paintSegments(0);
      return;
    }

    let ctx: AudioContext | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    let unlock: (() => void) | null = null;

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AudioCtx();
      ctx.resume().catch(() => {});

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const dataArray = new Uint8Array(analyser.fftSize);

      unlock = () => {
        if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
      };
      window.addEventListener('pointerdown', unlock, { passive: true });

      timer = setInterval(() => {
        if (mutedRef.current) {
          paintSegments(0);
          if (statusRef.current) statusRef.current.textContent = 'Signal Muted';
          return;
        }
        if (!ctx || ctx.state !== 'running') return;
        analyser.getByteTimeDomainData(dataArray);
        let sumSq = 0;
        for (let i = 0; i < dataArray.length; i++) {
          const norm = (dataArray[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / dataArray.length);
        const rawLevel = Math.min(100, Math.round(rms * 320));
        const effectiveLevel = Math.min(
          100,
          Math.round(rawLevel * Math.max(0.2, volumeRef.current / 100))
        );
        const activeCount = Math.round((effectiveLevel / 100) * LED_SEGMENTS);
        paintSegments(activeCount);
        if (statusRef.current) {
          statusRef.current.textContent = effectiveLevel > 82 ? 'Peak Hot' : 'Broadcast Ready';
        }
      }, 100);
    } catch {}

    return () => {
      if (timer) clearInterval(timer);
      if (unlock) window.removeEventListener('pointerdown', unlock);
      if (ctx && ctx.state !== 'closed') ctx.close().catch(() => {});
    };
  }, [stream]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div ref={statusRef} className="text-[11px] font-mono uppercase tracking-wider text-[#d6cbbd]/70">
          {muted ? 'Signal Muted' : 'Broadcast Ready'}
        </div>
        <span
          className={`px-2 py-0.5 rounded font-mono text-[11px] font-black border ${
            muted
              ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
              : 'bg-[#e8430a]/15 border-[#ff6b1a]/40 text-[#fbbf24]'
          }`}
        >
          {muted ? 'MUTE' : `${volume}%`}
        </span>
      </div>

      {/* 16-Segment LED Bar */}
      <div className="space-y-1">
        <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${LED_SEGMENTS}, minmax(0, 1fr))` }}>
          {Array.from({ length: LED_SEGMENTS }).map((_, i) => (
            <div
              key={i}
              ref={(el) => {
                segRefs.current[i] = el;
              }}
              className="h-4 rounded-[2px] transition-colors duration-75"
              style={{ backgroundColor: '#2a2019' }}
            />
          ))}
        </div>
        <div className="flex justify-between text-[9px] font-mono text-[#d6cbbd]/50 px-0.5">
          <span>-24</span>
          <span>-12</span>
          <span>-6</span>
          <span className="text-[#fbbf24]/80">0 dB</span>
        </div>
      </div>

      {/* Tactile Gain Fader */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] text-[#d6cbbd]/75 font-semibold">
          <span>Input Gain</span>
          <span className="font-mono text-[#f2ede8]">{volume}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={150}
          step={1}
          value={volume}
          onChange={(e) => onChangeVolume(Number(e.target.value))}
          aria-label="Microphone input gain"
          className="hc-slider"
        />
      </div>

      {/* Full-Width Kill-Switch Mute Button */}
      <button
        type="button"
        onClick={onToggleMute}
        className={`w-full min-h-[44px] rounded-lg font-condensed text-[13px] font-black uppercase tracking-wider flex items-center justify-center gap-2 touch-manipulation transition active:scale-[0.99] border cursor-pointer ${
          muted
            ? 'bg-rose-600 border-rose-300 text-white shadow-[0_0_16px_rgba(225,29,72,0.4)]'
            : 'bg-[#221913] hover:bg-[#2c2018] border-[#3a2818] text-[#f2ede8]'
        }`}
      >
        {muted ? <VolumeX size={16} /> : <Volume2 size={16} className="text-[#ff6b1a]" />}
        <span>{muted ? 'Unmute Courtside Mic' : 'Mute Courtside Mic'}</span>
      </button>
    </div>
  );
};

interface CourtInspectorProps {
  activeTab: StudioPanelTab;

  // Camera
  hasCamera: boolean;
  facingMode: 'environment' | 'user';
  onSelectFacingMode: (mode: 'environment' | 'user') => void;
  isScreenSharing: boolean;
  videoDevices: MediaDeviceInfo[];
  audioDevices: MediaDeviceInfo[];
  selectedVideoDeviceId: string;
  selectedAudioDeviceId: string;
  onSelectVideoDevice: (id: string) => void;
  onSelectAudioDevice: (id: string) => void;
  onRetryCamera: () => void;
  onFlipCamera: () => void;
  onToggleScreenShare: () => void;
  cameraCapabilities: ProCameraCapabilities;
  proCameraSettings: ProCameraSettings;
  onUpdateProCamera: (partial: Partial<ProCameraSettings>) => void;
  onSelectCameraResolution: (preset: '720p30' | '1080p30' | '1080p60') => void;
  showGrid: boolean;
  onToggleGrid: () => void;

  // Scores
  sessionUser?: string;

  // League Pack & Scoreboard Style
  activeLeaguePack: LeaguePackId;
  onSelectLeaguePack: (pack: LeaguePackId) => void;
  activeScoreboardStyle: ActiveScoreboardStyle;
  onSelectScoreboardStyle: (style: ActiveScoreboardStyle) => void;

  // Scenes & Layers
  layersSubMode?: 'layers' | 'scoreboard';
  onLayersSubModeChange?: (mode: 'layers' | 'scoreboard') => void;
  scenes: Scene[];
  activeSceneId: string;
  editingSceneId: string;
  selectedSourceId: string | null;
  onSelectScene: (id: string) => void;
  onAddScene: (name: string) => void;
  onDuplicateScene: (id: string) => void;
  onDeleteScene: (id: string) => void;
  onSelectSource: (id: string | null) => void;
  onAddSource: (type: SourceType) => void;
  onDeleteSource: (id: string) => void;
  onToggleSourceVisibility: (id: string) => void;
  onToggleSourceLock: (id: string) => void;
  onMoveSourceOrder: (id: string, dir: 'up' | 'down') => void;
  onOpenSourceProperties: (id: string) => void;
  transitionType: TransitionType;
  transitionDurationMs: number;
  onChangeTransitionType: (t: TransitionType) => void;
  onChangeTransitionDuration: (ms: number) => void;
  onTriggerTransition: () => void;

  // Brand Kit
  brandKit: BrandKit;
  onUpdateBrandKit: (kit: BrandKit) => void;

  // Audio & Replay
  audioLevel?: number;
  hostMediaStream?: MediaStream | null;
  hasAudio?: boolean;
  micVolume: number;
  micMuted: boolean;
  onChangeMicVolume: (v: number) => void;
  onToggleMicMute: () => void;
  onRetryMic?: () => void;
  onTriggerInstantReplay: () => void;
  recordingState: RecordingState;
  onDownloadRecording: () => void;

  // Chat / Ticker / Banner
  chatMessages: ChatMessage[];
  highlightedChat: ChatMessage | null;
  onHighlightChat: (msg: ChatMessage | null) => void;
  onSendChatMessage: (text: string) => void;
  tickerConfig: NewsTickerConfig;
  onUpdateTicker: (config: NewsTickerConfig) => void;
  activeBanner: StreamlabsBanner | null;
  onToggleBanner: (banner: StreamlabsBanner | null) => void;

  // Live WebRTC Guest Greenroom
  guestState?: GuestConnectionState;
  guestInfo?: GuestParticipantInfo | null;
  guestStream?: MediaStream | null;
  guestAudioLevel?: number;
  guestDisplayMode?: GuestDisplayMode;
  guestAudioMuted?: boolean;
  guestMonitorAudio?: boolean;
  onChangeGuestMode?: (mode: GuestDisplayMode) => void;
  onToggleGuestAudioMuted?: () => void;
  onToggleGuestMonitorAudio?: () => void;
  onOpenGuestInvite?: () => void;
  onKickGuest?: () => void;
}

export const CourtInspector: React.FC<CourtInspectorProps> = (props) => {
  const {
    activeTab,
    hasCamera,
    facingMode,
    onSelectFacingMode,
    isScreenSharing,
    videoDevices,
    audioDevices,
    selectedVideoDeviceId,
    selectedAudioDeviceId,
    onSelectVideoDevice,
    onSelectAudioDevice,
    onRetryCamera,
    onToggleScreenShare,
    cameraCapabilities,
    proCameraSettings,
    onUpdateProCamera,
    onSelectCameraResolution,
    showGrid,
    onToggleGrid,
    sessionUser,
    activeLeaguePack,
    onSelectLeaguePack,
    activeScoreboardStyle,
    onSelectScoreboardStyle,
    layersSubMode,
    onLayersSubModeChange,
    scenes,
    activeSceneId,
    editingSceneId,
    selectedSourceId,
    onSelectScene,
    onAddScene,
    onDuplicateScene,
    onDeleteScene,
    onSelectSource,
    onAddSource,
    onDeleteSource,
    onToggleSourceVisibility,
    onToggleSourceLock,
    onMoveSourceOrder,
    onOpenSourceProperties,
    transitionType,
    transitionDurationMs,
    onChangeTransitionType,
    onChangeTransitionDuration,
    onTriggerTransition,
    brandKit,
    onUpdateBrandKit,
    audioLevel = 0,
    hostMediaStream = null,
    hasAudio = true,
    micVolume,
    micMuted,
    onChangeMicVolume,
    onToggleMicMute,
    onRetryMic,
    onTriggerInstantReplay,
    recordingState,
    onDownloadRecording,
    chatMessages,
    highlightedChat,
    onHighlightChat,
    onSendChatMessage,
    tickerConfig,
    onUpdateTicker,
    activeBanner,
    onToggleBanner,
    guestState = 'idle',
    guestInfo = null,
    guestStream = null,
    guestAudioLevel = 0,
    guestDisplayMode = 'off',
    guestAudioMuted = false,
    guestMonitorAudio = false,
    onChangeGuestMode,
    onToggleGuestAudioMuted,
    onToggleGuestMonitorAudio,
    onOpenGuestInvite,
    onKickGuest,
  } = props;

  const guestPreviewRef = useRef<HTMLVideoElement | null>(null);
  React.useEffect(() => {
    const el = guestPreviewRef.current;
    if (!el) return;
    if (guestStream) {
      if (el.srcObject !== guestStream) {
        el.srcObject = guestStream;
      }
      el.play().catch(() => {});
    } else {
      el.srcObject = null;
    }
  }, [guestStream, activeTab]);

  const [internalLayersSubMode, setInternalLayersSubMode] = useState<'layers' | 'scoreboard'>('layers');
  const [scoreboardSubMode, setScoreboardSubMode] = useState<'control' | 'shotclock' | 'camera'>('control');
  const effectiveLayersSubMode = layersSubMode ?? internalLayersSubMode;
  const setEffectiveLayersSubMode = (mode: 'layers' | 'scoreboard') => {
    if (onLayersSubModeChange) {
      onLayersSubModeChange(mode);
    } else {
      setInternalLayersSubMode(mode);
    }
  };
  const [showAddLayerMenu, setShowAddLayerMenu] = useState(false);
  const [isProcessingLogo, setIsProcessingLogo] = useState(false);
  const [logoUploadError, setLogoUploadError] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [bannerTitle, setBannerTitle] = useState(activeBanner?.title || 'HOOP CULTURE CHAMPIONSHIPS');
  const [bannerSubtitle, setBannerSubtitle] = useState(activeBanner?.subtitle || 'LIVE COURTSIDE BROADCAST');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const editingSceneIndex = Math.max(
    0,
    scenes.findIndex((s) => s.id === editingSceneId)
  );
  const editingScene = scenes[editingSceneIndex] || scenes[0];
  const sortedSources = [...(editingScene?.sources || [])].sort((a, b) => b.zIndex - a.zIndex);

  const activeScoreUser =
    resolveScoreboardSessionUser(
      sessionUser,
      typeof window !== 'undefined' ? localStorage.getItem('hc_session_user') : null
    ) || 'default';

  const embeddedBoardUrl =
    scoreboardSubMode === 'camera'
      ? `/overlays/camera.html?user=${encodeURIComponent(activeScoreUser)}`
      : `/overlays/${scoreboardSubMode}.html?user=${encodeURIComponent(activeScoreUser)}&embed=1`;

  const isLogoEnabled = brandKit.logoEnabled !== false;
  const effectiveLogoUrl = normalizeBrandLogoUrl(brandKit.logoUrl);
  const logoOpacity = Math.min(1, Math.max(0.2, brandKit.logoOpacity ?? 0.92));
  const logoWidth = Math.min(280, Math.max(60, brandKit.logoWidth || 140));

  const pickerRowCls =
    'relative w-full min-h-[44px] rounded-lg bg-[#110c09] hover:bg-[#1e1611] border border-[#2d2119] px-3 py-2 flex items-center justify-between gap-2 transition touch-manipulation cursor-pointer';

  const rearDevices = videoDevices.filter(
    (d) => /back|rear|environment/i.test(d.label || '') && !/front|user|selfie/i.test(d.label || '')
  );
  const frontDevices = videoDevices.filter((d) => /front|user|selfie/i.test(d.label || ''));
  const filteredVideoDevices =
    facingMode === 'environment' && rearDevices.length > 0
      ? rearDevices
      : facingMode === 'user' && frontDevices.length > 0
        ? frontDevices
        : videoDevices;
  const autoLensLabel =
    facingMode === 'environment'
      ? 'Auto Back Primary'
      : facingMode === 'user'
        ? 'Auto Front Primary'
        : 'Auto Primary Lens';

  const selectedDeviceLabel = (() => {
    if (!selectedVideoDeviceId) return hasCamera ? autoLensLabel : 'Tap to Connect';
    const found = videoDevices.find((d) => d.deviceId === selectedVideoDeviceId);
    return found?.label || autoLensLabel;
  })();

  const selectedAudioLabel = (() => {
    if (!selectedAudioDeviceId) return 'Default Mic';
    const found = audioDevices.find((d) => d.deviceId === selectedAudioDeviceId);
    return found?.label || 'Selected Mic';
  })();

  const handleLogoFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/') && !/\.(png|jpe?g|webp|gif|svg|avif)$/i.test(file.name)) {
      setLogoUploadError('Please select a PNG, JPG, WebP, or SVG image.');
      return;
    }
    setLogoUploadError(null);
    setIsProcessingLogo(true);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 500;
          const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          const ctx = c.getContext('2d');
          if (!ctx) throw new Error('Canvas unavailable');
          ctx.drawImage(img, 0, 0, w, h);
          const pngUrl = c.toDataURL('image/png');
          onUpdateBrandKit({ ...brandKit, logoUrl: pngUrl, logoEnabled: true });
        } catch {
          setLogoUploadError('Could not process that logo image.');
        } finally {
          setIsProcessingLogo(false);
        }
      };
      img.onerror = () => {
        setIsProcessingLogo(false);
        setLogoUploadError('Could not decode image.');
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  /* ════ TAB: DECK -> SCOREBOARD SUB-MODE ════ */
  if (activeTab === 'layers' && effectiveLayersSubMode === 'scoreboard') {
    return (
      <div className="w-full h-full flex flex-col bg-[#0d0907] text-[#f2ede8] select-none overflow-hidden p-2.5 gap-2">
        {/* Bold Top Segmented Bar: LAYERS (N) | SCOREBOARD */}
        <div className="grid grid-cols-2 gap-1 bg-[#16100c] border border-[#2c2018] p-1 rounded-lg shrink-0">
          <button
            type="button"
            onClick={() => setEffectiveLayersSubMode('layers')}
            className="h-9 rounded-md font-condensed text-[11.5px] font-black uppercase tracking-wider text-[#d6cbbd]/75 hover:text-white touch-manipulation transition cursor-pointer"
          >
            Layers ({sortedSources.length})
          </button>
          <button
            type="button"
            onClick={() => setEffectiveLayersSubMode('scoreboard')}
            className="h-9 rounded-md font-condensed text-[11.5px] font-black uppercase tracking-wider bg-[#e8430a] text-white shadow-[0_0_12px_rgba(232,67,10,0.35)] touch-manipulation transition cursor-pointer"
          >
            Scoreboard
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="grid grid-cols-3 gap-1 bg-[#16100c] border border-[#2c2018] p-1 rounded-lg flex-1">
            {(
              [
                { id: 'control', label: 'Control' },
                { id: 'shotclock', label: 'Shot Clock' },
                { id: 'camera', label: 'AI Cam' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setScoreboardSubMode(m.id)}
                className={`h-8 rounded-md font-condensed text-[11px] font-black uppercase tracking-wider touch-manipulation transition cursor-pointer ${
                  scoreboardSubMode === m.id
                    ? 'bg-[#e8430a] text-white'
                    : 'text-[#d6cbbd]/75 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <a
            href={`/overlays/${scoreboardSubMode}.html?user=${encodeURIComponent(activeScoreUser)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="w-10 h-10 rounded-lg bg-[#16100c] border border-[#2c2018] text-[#fbbf24] hover:border-[#ff6b1a]/60 flex items-center justify-center shrink-0 touch-manipulation"
            title="Open Scoreboard in new tab"
          >
            <ExternalLink size={15} />
          </a>
        </div>

        <div className="flex-1 min-h-0 rounded-lg overflow-hidden border border-[#2c2018] bg-[#080605]">
          <iframe
            key={embeddedBoardUrl}
            src={embeddedBoardUrl}
            className="w-full h-full border-0 bg-[#080605]"
            title="Hoop Culture Scoreboard Controller"
            allow="camera; microphone; autoplay"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full overflow-y-auto no-scrollbar bg-[#0d0907] text-[#f2ede8] select-none p-2.5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-2.5">
      {/* ════ TAB 1: CAMERA CONTROL RACK ════ */}
      {activeTab === 'camera' && (
        <>
          <RackModule title="Camera Input & Mode">
            {/* 2-Column Hardware Lens Keys */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onSelectFacingMode('environment')}
                className={`rounded-lg border overflow-hidden touch-manipulation transition active:scale-[0.98] cursor-pointer ${
                  facingMode === 'environment' && !isScreenSharing
                    ? 'bg-[#22140d] border-[#e8430a] text-white'
                    : 'bg-[#110c09] border-[#2d2119] text-[#d6cbbd]/80 hover:text-white'
                }`}
              >
                <div className={`h-1 w-full ${facingMode === 'environment' && !isScreenSharing ? 'bg-[#e8430a]' : 'bg-[#261b14]'}`} />
                <div className="py-2.5 px-2 flex items-center justify-center gap-1.5 font-condensed text-[12px] font-black uppercase tracking-wider">
                  <Camera size={14} className={facingMode === 'environment' && !isScreenSharing ? 'text-[#ff6b1a]' : ''} />
                  <span>Rear Court</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onSelectFacingMode('user')}
                className={`rounded-lg border overflow-hidden touch-manipulation transition active:scale-[0.98] cursor-pointer ${
                  facingMode === 'user' && !isScreenSharing
                    ? 'bg-[#22140d] border-[#e8430a] text-white'
                    : 'bg-[#110c09] border-[#2d2119] text-[#d6cbbd]/80 hover:text-white'
                }`}
              >
                <div className={`h-1 w-full ${facingMode === 'user' && !isScreenSharing ? 'bg-[#e8430a]' : 'bg-[#261b14]'}`} />
                <div className="py-2.5 px-2 flex items-center justify-center gap-1.5 font-condensed text-[12px] font-black uppercase tracking-wider">
                  <SwitchCamera size={14} className={facingMode === 'user' && !isScreenSharing ? 'text-[#ff6b1a]' : ''} />
                  <span>Front Cam</span>
                </div>
              </button>
            </div>

            {/* Direct 3-Key Capture Resolution Matrix (4K is Recording-only for silky 60 FPS preview) */}
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: '720p30', main: '720p', sub: '30 FPS' },
                  { id: '1080p30', main: '1080p', sub: '30 FPS' },
                  { id: '1080p60', main: '1080p', sub: '60 FPS' },
                ] as const
              ).map((p) => {
                const active = proCameraSettings.resolutionPreset === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelectCameraResolution(p.id)}
                    className={`py-2 px-1 rounded-lg border flex flex-col items-center justify-center leading-none touch-manipulation transition cursor-pointer ${
                      active
                        ? 'bg-[#e8430a]/20 border-[#e8430a] text-white'
                        : 'bg-[#110c09] border-[#2d2119] text-[#d6cbbd]/75 hover:text-white'
                    }`}
                  >
                    <span className="font-mono text-[11px] font-black">{p.main}</span>
                    <span className={`text-[8.5px] font-mono mt-0.5 ${active ? 'text-[#fbbf24]' : 'text-[#d6cbbd]/50'}`}>
                      {p.sub}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Full-Row Native Physical Lens Selector */}
            <div className={pickerRowCls}>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#d6cbbd]/75 shrink-0">
                Lens
              </span>
              <span className="flex items-center gap-1 min-w-0 text-[12px] font-bold text-[#ff6b1a]">
                <span className="truncate max-w-[160px]">{selectedDeviceLabel}</span>
                <ChevronsUpDown size={13} className="shrink-0 opacity-80" />
              </span>
              <select
                value={selectedVideoDeviceId}
                onChange={(e) => onSelectVideoDevice(e.target.value)}
                aria-label="Select camera lens"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              >
                <option value="" className="bg-[#1b1511] text-white">
                  {hasCamera ? autoLensLabel : 'Reconnect Camera'}
                </option>
                {filteredVideoDevices.map((dev, idx) => (
                  <option key={dev.deviceId || idx} value={dev.deviceId} className="bg-[#1b1511] text-white">
                    {dev.label || `Camera ${idx + 1}`}
                  </option>
                ))}
              </select>
            </div>
          </RackModule>

          {/* Live WebRTC Guest Greenroom (Intermission / Interview Remote Phone) */}
          <RackModule
            title="Guest Greenroom (WebRTC)"
            rightSlot={
              <span
                className={`px-1.5 py-0.5 rounded font-mono text-[9px] font-black uppercase border ${
                  guestState === 'connected' && guestDisplayMode !== 'off'
                    ? 'bg-red-600/90 border-red-400 text-white animate-pulse'
                    : guestState === 'connected'
                      ? 'bg-emerald-500/20 border-emerald-500/60 text-emerald-300'
                      : guestState === 'connecting'
                        ? 'bg-[#fbbf24]/20 border-[#fbbf24]/60 text-[#fbbf24]'
                        : 'bg-[#110c09] border-[#2d2119] text-[#d6cbbd]/60'
                }`}
              >
                {guestState === 'connected' && guestDisplayMode !== 'off'
                  ? `ON AIR • ${guestDisplayMode.toUpperCase()}`
                  : guestState === 'connected'
                    ? 'BACKSTAGE'
                    : guestState === 'connecting'
                      ? 'CONNECTING'
                      : 'READY'}
              </span>
            }
          >
            {guestState === 'connected' || guestState === 'connecting' ? (
              <div className="space-y-2">
                <div className="relative w-full aspect-video rounded-lg overflow-hidden bg-black border border-[#2d2119]">
                  <video
                    ref={guestPreviewRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center justify-between gap-1 pointer-events-none">
                    <span className="px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-bold text-white truncate">
                      {guestInfo?.name || 'Remote Guest'}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-black/75 text-[9px] font-mono text-[#fbbf24] shrink-0">
                      {guestInfo?.role || 'Guest'}
                    </span>
                  </div>
                </div>

                {/* Live Guest Mic Level Bar (zero-re-render DOM ref meter) */}
                <LiveStreamMeterBar
                  stream={guestStream}
                  muted={guestAudioMuted}
                  label="GUEST MIC"
                />

                {/* 4-Key Live Layout Bar */}
                <div className="grid grid-cols-4 gap-1">
                  {(
                    [
                      { id: 'off', label: 'Off' },
                      { id: 'full', label: 'Guest' },
                      { id: 'split', label: 'Split' },
                      { id: 'pip', label: 'PiP' },
                    ] as const
                  ).map((m) => {
                    const active = guestDisplayMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onChangeGuestMode?.(m.id)}
                        className={`h-8 rounded-lg border font-condensed text-[11px] font-black uppercase tracking-wider touch-manipulation transition cursor-pointer ${
                          active
                            ? 'bg-[#e8430a] border-[#fbbf24]/60 text-white shadow'
                            : 'bg-[#110c09] border-[#2d2119] text-[#d6cbbd]/80 hover:text-white'
                        }`}
                      >
                        {m.label}
                      </button>
                    );
                  })}
                </div>

                {/* Audio + Drop Row */}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onToggleGuestAudioMuted?.()}
                    className={`h-8 rounded-lg border px-2 flex items-center justify-center gap-1 font-condensed text-[10.5px] font-black uppercase tracking-wider touch-manipulation cursor-pointer ${
                      guestAudioMuted
                        ? 'bg-rose-950/60 border-rose-500/50 text-rose-300'
                        : 'bg-[#110c09] border-emerald-500/40 text-emerald-300'
                    }`}
                    title="Mute or unmute guest voice on the live stream"
                  >
                    {guestAudioMuted ? <VolumeX size={12} /> : <Volume2 size={12} />}
                    <span>{guestAudioMuted ? 'Mic Muted' : 'Mic Live'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleGuestMonitorAudio?.()}
                    className={`h-8 rounded-lg border px-2 flex items-center justify-center gap-1 font-condensed text-[10.5px] font-black uppercase tracking-wider touch-manipulation cursor-pointer ${
                      guestMonitorAudio
                        ? 'bg-[#fbbf24]/20 border-[#fbbf24] text-[#fbbf24]'
                        : 'bg-[#110c09] border-[#2d2119] text-[#d6cbbd]/75'
                    }`}
                    title="Play guest audio through this device speaker"
                  >
                    <Headphones size={12} />
                    <span>{guestMonitorAudio ? 'Hear ON' : 'Hear OFF'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onOpenGuestInvite?.()}
                    className="h-8 rounded-lg border border-[#2d2119] bg-[#110c09] hover:border-[#ff6b1a]/50 text-[#d6cbbd] font-condensed text-[10.5px] font-black uppercase tracking-wider flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <UserPlus size={12} />
                    <span>Invite Link</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onKickGuest?.()}
                    className="h-8 rounded-lg border border-rose-500/35 bg-rose-950/40 hover:bg-rose-900/50 text-rose-300 font-condensed text-[10.5px] font-black uppercase tracking-wider flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <UserMinus size={12} />
                    <span>Drop Guest</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="text-[11px] text-[#d6cbbd]/70 flex items-center gap-1.5">
                  <Users size={13} className="text-[#fbbf24] shrink-0" />
                  <span>Bring a second phone live for Intermission or Interview.</span>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenGuestInvite?.()}
                  className="w-full min-h-[38px] rounded-lg bg-[#e8430a]/18 hover:bg-[#e8430a]/30 border border-[#e8430a]/60 text-[#fbbf24] font-condensed text-[11.5px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 touch-manipulation transition cursor-pointer"
                >
                  <UserPlus size={14} />
                  <span>Invite Guest (Link)</span>
                </button>
              </div>
            )}
          </RackModule>

          {/* Court Zoom & Aim Matrix */}
          <RackModule
            title="Court Zoom & Aim"
            rightSlot={
              <span className="font-mono text-[11px] font-black text-[#ff6b1a]">
                {proCameraSettings.zoom.toFixed(1)}x
              </span>
            }
          >
            <div className="grid grid-cols-4 gap-1.5">
              {[1, 2, 3, 5].map((z) => {
                const active = Math.abs(proCameraSettings.zoom - z) < 0.2;
                return (
                  <button
                    key={z}
                    type="button"
                    onClick={() =>
                      onUpdateProCamera({ zoom: z, ...(z === 1 ? { panX: 0, panY: 0 } : {}) })
                    }
                    className={`h-9 rounded-lg border font-mono text-[12px] font-black touch-manipulation transition cursor-pointer ${
                      active
                        ? 'bg-[#e8430a] border-[#fbbf24]/60 text-white'
                        : 'bg-[#110c09] border-[#2d2119] text-[#d6cbbd]/80 hover:text-white'
                    }`}
                  >
                    {z}x
                  </button>
                );
              })}
            </div>
            <input
              type="range"
              min={1}
              max={5}
              step={0.1}
              value={proCameraSettings.zoom}
              onChange={(e) => {
                const z = parseFloat(e.target.value);
                onUpdateProCamera({ zoom: z, ...(z <= 1.05 ? { panX: 0, panY: 0 } : {}) });
              }}
              className="hc-slider"
            />
            {proCameraSettings.zoom > 1.05 && (
              <div className="space-y-2 pt-2 border-t border-[#2c2018]">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#d6cbbd]/70">
                    Pan Court Framing
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateProCamera({ panX: 0, panY: 0 })}
                    className="px-2 py-0.5 rounded bg-[#241b15] border border-[#3a2818] text-[10px] font-bold text-[#fbbf24] touch-manipulation cursor-pointer"
                  >
                    Center
                  </button>
                </div>
                <div>
                  <div className="flex justify-between text-[10px] text-[#d6cbbd]/70 mb-1">
                    <span>Pan X</span>
                    <span className="font-mono text-[#f2ede8]">{Math.round((proCameraSettings.panX || 0) * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={-1}
                    max={1}
                    step={0.05}
                    value={proCameraSettings.panX || 0}
                    onChange={(e) => onUpdateProCamera({ panX: parseFloat(e.target.value) })}
                    className="hc-slider"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[10px] text-[#d6cbbd]/70 mb-1">
                    <span>Pan Y</span>
                    <span className="font-mono text-[#f2ede8]">{Math.round((proCameraSettings.panY || 0) * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={-1}
                    max={1}
                    step={0.05}
                    value={proCameraSettings.panY || 0}
                    onChange={(e) => onUpdateProCamera({ panY: parseFloat(e.target.value) })}
                    className="hc-slider"
                  />
                </div>
              </div>
            )}
          </RackModule>

          {/* Illuminated Hardware Quick-Toggle Pad Grid */}
          <RackModule title="Quick Controls">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onUpdateProCamera({ mirror: !proCameraSettings.mirror })}
                className={`min-h-[44px] rounded-lg border px-2 flex items-center justify-center gap-1.5 font-condensed text-[11.5px] font-black uppercase tracking-wider touch-manipulation transition cursor-pointer ${
                  proCameraSettings.mirror
                    ? 'bg-[#e8430a]/22 border-[#e8430a] text-[#fbbf24]'
                    : 'bg-[#110c09] border-[#2d2119] text-[#d6cbbd]/80 hover:text-white'
                }`}
              >
                <FlipHorizontal size={14} />
                <span>Mirror {proCameraSettings.mirror ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleGrid}
                className={`min-h-[44px] rounded-lg border px-2 flex items-center justify-center gap-1.5 font-condensed text-[11.5px] font-black uppercase tracking-wider touch-manipulation transition cursor-pointer ${
                  showGrid
                    ? 'bg-[#e8430a]/22 border-[#e8430a] text-[#fbbf24]'
                    : 'bg-[#110c09] border-[#2d2119] text-[#d6cbbd]/80 hover:text-white'
                }`}
              >
                <Grid size={14} />
                <span>Grid {showGrid ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleScreenShare}
                className={`min-h-[44px] rounded-lg border px-2 flex items-center justify-center gap-1.5 font-condensed text-[11.5px] font-black uppercase tracking-wider touch-manipulation transition cursor-pointer ${
                  isScreenSharing
                    ? 'bg-[#fbbf24]/20 border-[#fbbf24] text-[#fbbf24]'
                    : 'bg-[#110c09] border-[#2d2119] text-[#d6cbbd]/80 hover:text-white'
                }`}
              >
                <Monitor size={14} />
                <span>{isScreenSharing ? 'Sharing' : 'Share Scr'}</span>
              </button>

              <button
                type="button"
                onClick={onRetryCamera}
                className="min-h-[44px] rounded-lg border border-[#2d2119] bg-[#110c09] hover:border-[#ff6b1a]/50 px-2 flex items-center justify-center gap-1.5 font-condensed text-[11.5px] font-black uppercase tracking-wider text-[#f2ede8] touch-manipulation transition cursor-pointer"
              >
                <RefreshCw size={14} className="text-[#ff6b1a]" />
                <span>Sync Cam</span>
              </button>

              {cameraCapabilities.torchSupported && (
                <button
                  type="button"
                  onClick={() => onUpdateProCamera({ torch: !proCameraSettings.torch })}
                  className={`col-span-2 min-h-[44px] rounded-lg border px-2 flex items-center justify-center gap-1.5 font-condensed text-[11.5px] font-black uppercase tracking-wider touch-manipulation transition cursor-pointer ${
                    proCameraSettings.torch
                      ? 'bg-[#fbbf24]/20 border-[#fbbf24] text-[#fbbf24]'
                      : 'bg-[#110c09] border-[#2d2119] text-[#d6cbbd]/80 hover:text-white'
                  }`}
                >
                  <Flashlight size={14} />
                  <span>Spotlight Torch {proCameraSettings.torch ? 'ON' : 'OFF'}</span>
                </button>
              )}
            </div>
          </RackModule>

          {/* Color Grade Rack */}
          <RackModule
            title="Color Grade"
            rightSlot={
              <button
                type="button"
                onClick={() =>
                  onUpdateProCamera({
                    brightness: 100,
                    contrast: 100,
                    saturation: 100,
                    exposureCompensation: 0,
                  })
                }
                className="font-mono text-[10px] font-bold uppercase text-[#ff6b1a] hover:underline cursor-pointer"
              >
                Reset
              </button>
            }
          >
            <div className="space-y-2.5">
              <div>
                <div className="flex justify-between text-[11px] text-[#d6cbbd]/75 mb-1">
                  <span>Brightness</span>
                  <span className="font-mono text-[#f2ede8]">{proCameraSettings.brightness}%</span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={140}
                  value={proCameraSettings.brightness}
                  onChange={(e) => onUpdateProCamera({ brightness: Number(e.target.value) })}
                  className="hc-slider"
                />
              </div>
              <div>
                <div className="flex justify-between text-[11px] text-[#d6cbbd]/75 mb-1">
                  <span>Contrast</span>
                  <span className="font-mono text-[#f2ede8]">{proCameraSettings.contrast}%</span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={140}
                  value={proCameraSettings.contrast}
                  onChange={(e) => onUpdateProCamera({ contrast: Number(e.target.value) })}
                  className="hc-slider"
                />
              </div>
              <div>
                <div className="flex justify-between text-[11px] text-[#d6cbbd]/75 mb-1">
                  <span>Saturation</span>
                  <span className="font-mono text-[#f2ede8]">{proCameraSettings.saturation}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={160}
                  value={proCameraSettings.saturation}
                  onChange={(e) => onUpdateProCamera({ saturation: Number(e.target.value) })}
                  className="hc-slider"
                />
              </div>
            </div>
          </RackModule>
        </>
      )}

      {/* ════ TAB 3: BROADCAST AUDIO RACK ════ */}
      {activeTab === 'audio' && (
        <>
          <RackModule
            title="Microphone Source"
            rightSlot={
              <span
                className={`px-1.5 py-0.5 rounded font-mono text-[9px] font-black uppercase border ${
                  hasAudio
                    ? 'bg-emerald-500/20 border-emerald-500/60 text-emerald-300'
                    : 'bg-rose-500/20 border-rose-500/60 text-rose-300'
                }`}
              >
                {hasAudio ? 'LIVE' : 'NO MIC'}
              </span>
            }
          >
            <div className={pickerRowCls}>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#d6cbbd]/75 shrink-0">
                Input
              </span>
              <span className="flex items-center gap-1 min-w-0 text-[12px] font-bold text-[#ff6b1a]">
                <span className="truncate max-w-[160px]">{selectedAudioLabel}</span>
                <ChevronsUpDown size={13} className="shrink-0 opacity-80" />
              </span>
              <select
                value={selectedAudioDeviceId}
                onChange={(e) => onSelectAudioDevice(e.target.value)}
                aria-label="Select microphone input"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              >
                <option value="" className="bg-[#1b1511] text-white">Default Mic</option>
                {audioDevices.map((dev, idx) => (
                  <option key={dev.deviceId || idx} value={dev.deviceId} className="bg-[#1b1511] text-white">
                    {dev.label || `Mic ${idx + 1}`}
                  </option>
                ))}
              </select>
            </div>
            {!hasAudio && onRetryMic && (
              <button
                type="button"
                onClick={onRetryMic}
                className="w-full h-9 rounded-lg bg-rose-600/25 hover:bg-rose-600/40 border border-rose-500/60 text-rose-200 font-condensed text-[11.5px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw size={13} />
                <span>Reconnect Microphone</span>
              </button>
            )}
          </RackModule>

          <RackModule title="LED Broadcast VU Meter">
            <CourtAudioVuConsole
              level={audioLevel}
              stream={hostMediaStream}
              volume={micVolume}
              muted={micMuted}
              onChangeVolume={onChangeMicVolume}
              onToggleMute={onToggleMicMute}
            />
          </RackModule>

          {(guestState === 'connected' || guestState === 'connecting') && (
            <RackModule
              title="Remote Guest Audio"
              rightSlot={
                <span className="font-mono text-[9.5px] font-bold text-[#fbbf24] truncate max-w-[120px]">
                  {guestInfo?.name || 'Guest'}
                </span>
              }
            >
              <div className="space-y-2">
                <LiveStreamMeterBar
                  stream={guestStream}
                  muted={guestAudioMuted}
                  label="LIVE"
                  heightClass="h-2.5"
                />
                <button
                  type="button"
                  onClick={() => onToggleGuestAudioMuted?.()}
                  className={`w-full h-9 rounded-lg border flex items-center justify-center gap-1.5 font-condensed text-[11.5px] font-black uppercase tracking-wider cursor-pointer ${
                    guestAudioMuted
                      ? 'bg-rose-950/60 border-rose-500/50 text-rose-300'
                      : 'bg-[#110c09] border-emerald-500/45 text-emerald-300'
                  }`}
                >
                  {guestAudioMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
                  <span>{guestAudioMuted ? 'Guest Mic Muted' : 'Guest Mic Live on Stream'}</span>
                </button>
              </div>
            </RackModule>
          )}

          <RackModule title="Highlight & Capture Deck">
            <button
              type="button"
              onClick={onTriggerInstantReplay}
              className="w-full min-h-[48px] rounded-lg bg-[#fbbf24]/15 hover:bg-[#fbbf24]/25 border border-[#fbbf24]/55 text-[#fbbf24] font-condensed text-[14px] font-black uppercase tracking-wider flex items-center justify-center gap-2 touch-manipulation transition active:scale-[0.99] cursor-pointer"
            >
              <Zap size={17} strokeWidth={2.3} />
              <span>Play 10s Slow-Mo Replay</span>
            </button>

            {!recordingState.isRecording && recordingState.recordedBytes > 0 && (
              <button
                type="button"
                onClick={onDownloadRecording}
                className="w-full min-h-[44px] rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/50 text-emerald-300 font-condensed text-[13px] font-black uppercase tracking-wider flex items-center justify-center gap-2 touch-manipulation transition cursor-pointer"
              >
                <Download size={16} />
                <span>Save Local MP4 Recording</span>
              </button>
            )}
          </RackModule>
        </>
      )}

      {/* ════ TAB 4: DECK (LAYERS / SCOREBOARD SEGMENTED) ════ */}
      {activeTab === 'layers' && (
        <>
          {/* Bold Top Segmented Bar: LAYERS (N) | SCOREBOARD */}
          <div className="grid grid-cols-2 gap-1 bg-[#16100c] border border-[#2c2018] p-1 rounded-lg">
            <button
              type="button"
              onClick={() => setEffectiveLayersSubMode('layers')}
              className="h-9 rounded-md font-condensed text-[11.5px] font-black uppercase tracking-wider bg-[#e8430a] text-white shadow-[0_0_12px_rgba(232,67,10,0.35)] touch-manipulation transition cursor-pointer"
            >
              Layers ({sortedSources.length})
            </button>
            <button
              type="button"
              onClick={() => setEffectiveLayersSubMode('scoreboard')}
              className="h-9 rounded-md font-condensed text-[11.5px] font-black uppercase tracking-wider text-[#d6cbbd]/75 hover:text-white touch-manipulation transition cursor-pointer"
            >
              Scoreboard
            </button>
          </div>

          <RackModule
            title={getShortSceneLabel(editingScene?.name || 'Scene', editingScene?.id || '')}
            rightSlot={
              <span className="font-mono text-[10px] font-black text-[#ff6b1a]">
                DECK #{editingSceneIndex + 1}
              </span>
            }
          >
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => onAddScene(`Scene ${scenes.length + 1}`)}
                className="min-h-[38px] rounded-lg bg-[#110c09] border border-[#2d2119] hover:border-[#ff6b1a]/60 text-[#f2ede8] font-condensed text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1 touch-manipulation cursor-pointer"
              >
                <Plus size={13} className="text-[#ff6b1a]" />
                <span>New</span>
              </button>
              <button
                type="button"
                onClick={() => onDuplicateScene(editingSceneId)}
                className="min-h-[38px] rounded-lg bg-[#110c09] border border-[#2d2119] hover:border-[#ff6b1a]/60 text-[#f2ede8] font-condensed text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1 touch-manipulation cursor-pointer"
              >
                <Copy size={12} />
                <span>Copy</span>
              </button>
              <button
                type="button"
                disabled={scenes.length <= 1}
                onClick={() => onDeleteScene(editingSceneId)}
                className="min-h-[38px] rounded-lg bg-[#110c09] border border-[#2d2119] text-rose-300 disabled:opacity-40 font-condensed text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1 touch-manipulation cursor-pointer"
              >
                <Trash2 size={12} />
                <span>Del</span>
              </button>
            </div>
          </RackModule>

          <RackModule
            title="Scoreboard Style"
            rightSlot={
              <span className="font-mono text-[9.5px] font-black uppercase text-[#fbbf24]">
                {SCOREBOARD_STYLES.find((s) => s.id === activeScoreboardStyle)?.shortLabel || 'Pill'}
              </span>
            }
          >
            <div className="grid grid-cols-3 gap-1.5">
              {SCOREBOARD_STYLES.map((sb) => {
                const isSelected = activeScoreboardStyle === sb.id;
                return (
                  <button
                    key={sb.id}
                    type="button"
                    onClick={() => onSelectScoreboardStyle(sb.id)}
                    className={`min-h-[34px] px-1.5 rounded-lg border font-condensed text-[11px] font-black uppercase tracking-wider touch-manipulation transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#e8430a]/25 border-[#e8430a] text-[#fbbf24] shadow-[0_0_12px_rgba(232,67,10,0.3)]'
                        : 'bg-[#110c09] border-[#2d2119] text-[#d6cbbd]/80 hover:text-white hover:border-[#ff6b1a]/50'
                    }`}
                  >
                    {sb.shortLabel}
                  </button>
                );
              })}
            </div>
          </RackModule>

          <RackModule
            title={`Layer Stack (${sortedSources.length})`}
            rightSlot={
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowAddLayerMenu((v) => !v)}
                  className="px-2 py-0.5 rounded bg-[#e8430a] hover:bg-[#ff5a1f] text-white font-condensed text-[10.5px] font-black uppercase tracking-wider flex items-center gap-1 touch-manipulation cursor-pointer"
                >
                  <Plus size={12} />
                  <span>Add Layer</span>
                </button>
                {showAddLayerMenu && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setShowAddLayerMenu(false)} />
                    <div className="absolute right-0 top-7 w-48 bg-[#18110c] border border-[#e8430a]/45 rounded-xl shadow-2xl py-1 z-50">
                      {SOURCE_TYPES.map((st) => (
                        <button
                          key={st.type}
                          type="button"
                          onClick={() => {
                            onAddSource(st.type);
                            setShowAddLayerMenu(false);
                          }}
                          className="w-full min-h-[40px] px-3 py-1.5 text-left text-[12px] font-semibold text-[#f2ede8] hover:bg-[#e8430a]/15 flex items-center gap-2 cursor-pointer"
                        >
                          {st.icon}
                          <span>{st.label}</span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            }
          >
            <div className="space-y-2">
              {sortedSources.map((src) => {
                const selected = src.id === selectedSourceId;
                return (
                  <div
                    key={src.id}
                    onClick={() => onSelectSource(selected ? null : src.id)}
                    className={`rounded-lg p-2 space-y-1.5 cursor-pointer border transition touch-manipulation ${
                      selected
                        ? 'bg-[#22140d] border-[#e8430a]'
                        : 'bg-[#110c09] border-[#2d2119]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12.5px] font-bold text-[#f2ede8] truncate">{src.name}</span>
                      <span className="text-[9px] text-[#fbbf24]/80 uppercase font-mono shrink-0">{src.type}</span>
                    </div>
                    <div
                      className="grid grid-cols-6 gap-1 pt-1 border-t border-[#261b14]"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onMoveSourceOrder(src.id, 'up')}
                        className="h-8 rounded bg-[#1d1510] hover:bg-[#2a1e16] text-[#d6cbbd] hover:text-white flex items-center justify-center touch-manipulation cursor-pointer"
                        title="Move layer up"
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onMoveSourceOrder(src.id, 'down')}
                        className="h-8 rounded bg-[#1d1510] hover:bg-[#2a1e16] text-[#d6cbbd] hover:text-white flex items-center justify-center touch-manipulation cursor-pointer"
                        title="Move layer down"
                      >
                        <ArrowDown size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleSourceVisibility(src.id)}
                        className="h-8 rounded bg-[#1d1510] hover:bg-[#2a1e16] text-[#d6cbbd] hover:text-white flex items-center justify-center touch-manipulation cursor-pointer"
                        title={src.visible ? 'Hide layer' : 'Show layer'}
                      >
                        {src.visible ? <Eye size={13} /> : <EyeOff size={13} className="text-slate-600" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleSourceLock(src.id)}
                        className="h-8 rounded bg-[#1d1510] hover:bg-[#2a1e16] text-[#d6cbbd] hover:text-white flex items-center justify-center touch-manipulation cursor-pointer"
                        title={src.locked ? 'Unlock layer' : 'Lock layer'}
                      >
                        {src.locked ? <Lock size={13} className="text-[#fbbf24]" /> : <Unlock size={13} />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenSourceProperties(src.id)}
                        className="h-8 rounded bg-[#1d1510] hover:bg-[#2a1e16] text-[#d6cbbd] hover:text-white flex items-center justify-center touch-manipulation cursor-pointer"
                        title="Layer settings"
                      >
                        <Settings2 size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSource(src.id)}
                        className="h-8 rounded bg-[#1d1510] hover:bg-rose-600/25 text-[#d6cbbd] hover:text-rose-300 flex items-center justify-center touch-manipulation cursor-pointer"
                        title="Delete layer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </RackModule>

          {/* Direct 4-Key Transition Rack */}
          <RackModule
            title="Transitions"
            rightSlot={
              <span className="font-mono text-[10px] font-bold text-[#fbbf24]">
                {transitionType === 'stinger'
                  ? 'HC 2.0s'
                  : transitionType === 'cut'
                    ? '0ms'
                    : `${transitionDurationMs}ms`}
              </span>
            }
          >
            <div className="grid grid-cols-4 gap-1">
              {(['stinger', 'fade', 'slide', 'cut'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onChangeTransitionType(t)}
                  className={`h-9 rounded-lg border font-condensed text-[11px] font-black uppercase tracking-wider touch-manipulation transition cursor-pointer ${
                    transitionType === t
                      ? 'bg-[#e8430a]/22 border-[#e8430a] text-[#fbbf24]'
                      : 'bg-[#110c09] border-[#2d2119] text-[#d6cbbd]/75 hover:text-white'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            {transitionType === 'stinger' ? (
              <div className="px-2.5 py-2 rounded-lg bg-[#110c09] border border-[#2d2119] text-[10.5px] font-mono text-[#fbbf24]/90 text-center">
                Hoop Culture Logo Stinger • Cut 1.0s
              </div>
            ) : transitionType !== 'cut' ? (
              <input
                type="range"
                min={100}
                max={1200}
                step={50}
                value={Math.min(1200, Math.max(100, transitionDurationMs))}
                onChange={(e) => onChangeTransitionDuration(Number(e.target.value))}
                className="hc-slider"
              />
            ) : null}
            <button
              type="button"
              onClick={onTriggerTransition}
              className="w-full min-h-[44px] rounded-lg bg-gradient-to-r from-[#e8430a] to-[#ff6b1a] hover:brightness-110 text-white font-condensed text-[13.5px] font-black uppercase tracking-widest touch-manipulation active:scale-[0.99] cursor-pointer"
            >
              Trigger Transition
            </button>
          </RackModule>
        </>
      )}

      {/* ════ TAB 5: BRAND KIT, GRAPHICS & CHAT RACK ════ */}
      {activeTab === 'brand' && (
        <>
          <RackModule
            title="Watermark & Brand Kit"
            rightSlot={
              <button
                type="button"
                onClick={() => onUpdateBrandKit({ ...brandKit, logoEnabled: !isLogoEnabled })}
                className={`px-2 py-0.5 rounded font-mono text-[10px] font-black uppercase border touch-manipulation cursor-pointer ${
                  isLogoEnabled
                    ? 'bg-[#e8430a] border-[#fbbf24]/60 text-white'
                    : 'bg-[#110c09] border-[#3a2818] text-[#d6cbbd]/60'
                }`}
              >
                {isLogoEnabled ? 'ON AIR' : 'OFF'}
              </button>
            }
          >
            <div className="flex items-center gap-2.5">
              <div className="w-16 h-14 rounded-lg bg-[#080605] border border-[#2d2119] flex items-center justify-center p-1 shrink-0">
                {isLogoEnabled && effectiveLogoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={effectiveLogoUrl}
                    alt="Brand Logo"
                    className="max-h-full max-w-full object-contain"
                    style={{ opacity: logoOpacity }}
                  />
                ) : (
                  <span className="text-[10px] font-mono text-[#d6cbbd]/50">OFF</span>
                )}
              </div>
              <div className="flex-1 min-w-0 space-y-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={handleLogoFileUpload}
                />
                <button
                  type="button"
                  disabled={isProcessingLogo}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full h-9 rounded-lg bg-[#e8430a] hover:bg-[#ff5a1f] text-white font-condensed text-[12px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 touch-manipulation cursor-pointer"
                >
                  <Upload size={13} />
                  <span>{isProcessingLogo ? 'Uploading...' : 'Upload Logo'}</span>
                </button>
                <div className="grid grid-cols-3 gap-1">
                  <button
                    type="button"
                    onClick={() => onUpdateBrandKit({ ...brandKit, logoUrl: '/hc-live-app-icon.png', logoEnabled: true })}
                    className={`h-7 rounded border text-[9.5px] font-bold uppercase touch-manipulation cursor-pointer truncate px-1 ${
                      effectiveLogoUrl === '/hc-live-app-icon.png' && isLogoEnabled
                        ? 'bg-[#e8430a]/25 border-[#e8430a] text-[#fbbf24]'
                        : 'bg-[#221913] border-[#3a2818] text-[#f2ede8]'
                    }`}
                  >
                    HC Camera
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateBrandKit({ ...brandKit, logoUrl: '/hoop-culture-logo2.png', logoEnabled: true })}
                    className={`h-7 rounded border text-[9.5px] font-bold uppercase touch-manipulation cursor-pointer truncate px-1 ${
                      effectiveLogoUrl === '/hoop-culture-logo2.png' && isLogoEnabled
                        ? 'bg-[#e8430a]/25 border-[#e8430a] text-[#fbbf24]'
                        : 'bg-[#221913] border-[#3a2818] text-[#f2ede8]'
                    }`}
                  >
                    HC Official
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateBrandKit({ ...brandKit, logoUrl: '/hoop-culture-logo.jpg', logoEnabled: true })}
                    className={`h-7 rounded border text-[9.5px] font-bold uppercase touch-manipulation cursor-pointer truncate px-1 ${
                      effectiveLogoUrl === '/hoop-culture-logo.jpg' && isLogoEnabled
                        ? 'bg-[#e8430a]/25 border-[#e8430a] text-[#fbbf24]'
                        : 'bg-[#221913] border-[#3a2818] text-[#f2ede8]'
                    }`}
                  >
                    HC Emblem
                  </button>
                </div>
              </div>
            </div>
            {logoUploadError && <div className="text-[11px] text-rose-400">{logoUploadError}</div>}

            {/* 2x2 Visual Court Corner Placement Pads */}
            <div className="space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#d6cbbd]/65">
                Court Corner Placement
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'top-left', label: 'Top Left' },
                    { id: 'top-right', label: 'Top Right' },
                    { id: 'bottom-left', label: 'Bot Left' },
                    { id: 'bottom-right', label: 'Bot Right' },
                  ] as const
                ).map((pos) => {
                  const active = brandKit.logoPosition === pos.id;
                  return (
                    <button
                      key={pos.id}
                      type="button"
                      onClick={() => onUpdateBrandKit({ ...brandKit, logoPosition: pos.id })}
                      className={`h-9 rounded-lg border font-condensed text-[11.5px] font-black uppercase tracking-wider touch-manipulation transition cursor-pointer ${
                        active
                          ? 'bg-[#e8430a]/22 border-[#e8430a] text-[#fbbf24]'
                          : 'bg-[#110c09] border-[#2d2119] text-[#d6cbbd]/75 hover:text-white'
                      }`}
                    >
                      {pos.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div>
                <div className="flex justify-between text-[11px] text-[#d6cbbd]/75 mb-1">
                  <span>Size</span>
                  <span className="font-mono text-[#f2ede8]">{logoWidth}px</span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={280}
                  value={logoWidth}
                  onChange={(e) =>
                    onUpdateBrandKit({
                      ...brandKit,
                      logoWidth: Number(e.target.value),
                      logoHeight: Math.round(Number(e.target.value) * 0.65),
                    })
                  }
                  className="hc-slider"
                />
              </div>
              <div>
                <div className="flex justify-between text-[11px] text-[#d6cbbd]/75 mb-1">
                  <span>Opacity</span>
                  <span className="font-mono text-[#f2ede8]">{Math.round(logoOpacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={100}
                  value={Math.round(logoOpacity * 100)}
                  onChange={(e) => onUpdateBrandKit({ ...brandKit, logoOpacity: Number(e.target.value) / 100 })}
                  className="hc-slider"
                />
              </div>
            </div>
          </RackModule>

          <RackModule title="Broadcast Graphics">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onUpdateTicker({ ...tickerConfig, enabled: !tickerConfig.enabled })}
                className={`min-h-[42px] rounded-lg border font-condensed text-[11.5px] font-black uppercase tracking-wider touch-manipulation transition cursor-pointer ${
                  tickerConfig.enabled
                    ? 'bg-[#e8430a]/22 border-[#e8430a] text-[#fbbf24]'
                    : 'bg-[#110c09] border-[#2d2119] text-[#d6cbbd]/80'
                }`}
              >
                Ticker {tickerConfig.enabled ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() =>
                  onToggleBanner(
                    !activeBanner
                      ? {
                          id: `banner-${Date.now()}`,
                          enabled: true,
                          title: bannerTitle,
                          subtitle: bannerSubtitle,
                          theme: 'sports',
                        }
                      : null
                  )
                }
                className={`min-h-[42px] rounded-lg border font-condensed text-[11.5px] font-black uppercase tracking-wider touch-manipulation transition cursor-pointer ${
                  activeBanner
                    ? 'bg-[#e8430a]/22 border-[#e8430a] text-[#fbbf24]'
                    : 'bg-[#110c09] border-[#2d2119] text-[#d6cbbd]/80'
                }`}
              >
                Banner {activeBanner ? 'ON' : 'OFF'}
              </button>
            </div>

            {tickerConfig.enabled && (
              <input
                type="text"
                value={tickerConfig.text}
                onChange={(e) => onUpdateTicker({ ...tickerConfig, text: e.target.value })}
                className="w-full h-10 rounded-lg bg-[#110c09] border border-[#2d2119] px-3 text-[12px] text-[#f2ede8] focus:outline-none focus:border-[#e8430a]"
                placeholder="Scrolling ticker message..."
              />
            )}

            {activeBanner && (
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  value={bannerTitle}
                  onChange={(e) => {
                    const nextTitle = e.target.value;
                    setBannerTitle(nextTitle);
                    onToggleBanner({ ...activeBanner, title: nextTitle, subtitle: bannerSubtitle });
                  }}
                  className="h-10 rounded-lg bg-[#110c09] border border-[#2d2119] px-2.5 text-[12px] text-[#f2ede8] focus:outline-none focus:border-[#e8430a]"
                  placeholder="Title"
                />
                <input
                  type="text"
                  value={bannerSubtitle}
                  onChange={(e) => {
                    const nextSubtitle = e.target.value;
                    setBannerSubtitle(nextSubtitle);
                    onToggleBanner({ ...activeBanner, title: bannerTitle, subtitle: nextSubtitle });
                  }}
                  className="h-10 rounded-lg bg-[#110c09] border border-[#2d2119] px-2.5 text-[12px] text-[#f2ede8] focus:outline-none focus:border-[#e8430a]"
                  placeholder="Subtitle"
                />
              </div>
            )}
          </RackModule>

          <RackModule title="Live Stream Chat">
            <div className="max-h-28 overflow-y-auto space-y-1">
              {chatMessages.slice(0, 6).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onHighlightChat(highlightedChat?.id === m.id ? null : m)}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] touch-manipulation transition cursor-pointer ${
                    highlightedChat?.id === m.id
                      ? 'bg-[#e8430a]/25 text-white border border-[#e8430a]'
                      : 'bg-[#110c09] text-[#d6cbbd] border border-transparent'
                  }`}
                >
                  <span className="font-bold text-[#ff6b1a]">{m.sender}: </span>
                  <span>{m.message}</span>
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!chatInput.trim()) return;
                onSendChatMessage(chatInput.trim());
                setChatInput('');
              }}
              className="flex gap-1.5"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Send message..."
                className="flex-1 h-9 rounded-lg bg-[#110c09] border border-[#2d2119] px-2.5 text-[12px] text-[#f2ede8] focus:outline-none focus:border-[#e8430a]"
              />
              <button
                type="submit"
                className="w-10 h-9 rounded-lg bg-[#e8430a] hover:bg-[#ff5a1f] text-white flex items-center justify-center shrink-0 touch-manipulation cursor-pointer"
                aria-label="Send chat message"
              >
                <Send size={14} />
              </button>
            </form>
          </RackModule>
        </>
      )}

      {/* ════ TAB 6: SCENES GRID (PHONE PORTRAIT & PHONE LANDSCAPE) ════ */}
      {activeTab === 'scenes' && (
        <>
          <RackModule
            title="League Pack"
            rightSlot={
              <span className="font-mono text-[10px] font-black text-[#fbbf24]">
                {LEAGUE_PACKS[activeLeaguePack]?.short || 'HC'}
              </span>
            }
          >
            <div className="grid grid-cols-2 gap-1.5">
              {LEAGUE_PACK_LIST.map((pack) => {
                const isSelected = activeLeaguePack === pack.id;
                return (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => onSelectLeaguePack(pack.id)}
                    className={`min-h-[42px] px-2 rounded-lg border flex items-center gap-2 text-left touch-manipulation transition active:scale-[0.98] cursor-pointer ${
                      isSelected
                        ? 'bg-[#e8430a]/22 border-[#e8430a] text-white shadow-[0_0_14px_rgba(232,67,10,0.35)]'
                        : 'bg-[#110c09] border-[#2d2119] text-[#d6cbbd]/80 hover:text-white hover:border-[#ff6b1a]/50'
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={pack.logoUrl}
                      alt={pack.name}
                      className="w-6 h-6 rounded object-contain shrink-0 bg-black/40 p-0.5"
                    />
                    <span className="font-condensed text-[11.5px] font-black uppercase tracking-wide truncate">
                      {pack.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </RackModule>

          <RackModule
            title="Scoreboard Overlay"
            rightSlot={
              <span className="font-mono text-[10px] font-black text-[#fbbf24]">
                {SCOREBOARD_STYLES.find((s) => s.id === activeScoreboardStyle)?.label || 'Stadium Pill'}
              </span>
            }
          >
            <div className="grid grid-cols-3 gap-1.5">
              {SCOREBOARD_STYLES.map((sb) => {
                const isSelected = activeScoreboardStyle === sb.id;
                return (
                  <button
                    key={sb.id}
                    type="button"
                    onClick={() => onSelectScoreboardStyle(sb.id)}
                    className={`min-h-[36px] px-1.5 rounded-lg border font-condensed text-[10.5px] font-black uppercase tracking-wide touch-manipulation transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#e8430a]/24 border-[#e8430a] text-[#fbbf24] shadow-[0_0_12px_rgba(232,67,10,0.3)]'
                        : 'bg-[#110c09] border-[#2d2119] text-[#d6cbbd]/80 hover:text-white hover:border-[#ff6b1a]/50'
                    }`}
                  >
                    {sb.label}
                  </button>
                );
              })}
            </div>
          </RackModule>

          <RackModule
            title={`Court Scenes (${scenes.length})`}
            rightSlot={
              <span className="font-mono text-[10px] font-black text-[#fbbf24]">
                ON AIR #{Math.max(1, scenes.findIndex((s) => s.id === activeSceneId) + 1)}
              </span>
            }
          >
            <div className="grid grid-cols-2 gap-2">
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
                    className={`rounded-lg overflow-hidden border text-left touch-manipulation transition active:scale-[0.98] cursor-pointer flex flex-col bg-[#110c09] ${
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
                      <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/75 border border-white/10 font-mono text-[8.5px] font-black text-[#fbbf24]">
                        {num}
                      </span>
                      {isActive && (
                        <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-[#e8430a] border border-[#fbbf24]/60 text-[8px] font-mono font-black uppercase tracking-wider text-white flex items-center gap-1 shadow">
                          <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                          On Air
                        </span>
                      )}
                    </div>
                    <div className="px-2 py-1.5 bg-[#16100c] border-t border-[#261b14] flex items-center justify-between gap-1">
                      <span
                        className={`font-condensed text-[11.5px] font-black uppercase tracking-wide truncate ${
                          isActive ? 'text-white' : 'text-[#d6cbbd]/85'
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

            <div className="grid grid-cols-3 gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => onAddScene(`Scene ${scenes.length + 1}`)}
                className="min-h-[38px] rounded-lg bg-[#e8430a]/18 hover:bg-[#e8430a]/30 border border-[#e8430a]/55 text-[#ff6b1a] font-condensed text-[11.5px] font-black uppercase tracking-wider flex items-center justify-center gap-1 touch-manipulation cursor-pointer"
              >
                <Plus size={13} strokeWidth={2.5} />
                <span>New</span>
              </button>
              <button
                type="button"
                onClick={() => onDuplicateScene(editingSceneId)}
                className="min-h-[38px] rounded-lg bg-[#110c09] border border-[#2d2119] hover:border-[#ff6b1a]/60 text-[#f2ede8] font-condensed text-[11.5px] font-black uppercase tracking-wider flex items-center justify-center gap-1 touch-manipulation cursor-pointer"
              >
                <Copy size={12} />
                <span>Copy</span>
              </button>
              <button
                type="button"
                disabled={scenes.length <= 1}
                onClick={() => onDeleteScene(editingSceneId)}
                className="min-h-[38px] rounded-lg bg-[#110c09] border border-[#2d2119] text-rose-300 disabled:opacity-40 font-condensed text-[11.5px] font-black uppercase tracking-wider flex items-center justify-center gap-1 touch-manipulation cursor-pointer"
              >
                <Trash2 size={12} />
                <span>Del</span>
              </button>
            </div>
          </RackModule>
        </>
      )}
    </div>
  );
};
