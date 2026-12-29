'use client';

import React, { useState } from 'react';
import {
  Radio,
  Video,
  Users,
  Layers,
  Sparkles,
  Tv,
  Mic,
  Volume2,
  Smartphone,
  Tablet,
  Monitor,
  Columns2,
  EyeOff,
  SlidersHorizontal,
  Play,
  CircleDot,
} from 'lucide-react';

const DISPLAY_STYLE = { fontFamily: "'Anton', sans-serif" } as const;
const COND_STYLE = { fontFamily: "'Barlow Condensed', sans-serif" } as const;

type HeroSceneId = 'live' | 'starting' | 'guest' | 'intermission';
type PackId = 'hoopculture' | 'afbl' | 'tnbl' | '6ixside';
type PackSceneId = 'intro' | 'live' | 'intermission';
type OverlayId = 'stadium-pill' | 'scorebug-2' | 'lower-third' | 'nbc-pro' | 'classic-nba' | 'off';

interface LeaguePackItem {
  id: PackId;
  name: string;
  short: string;
  eyebrow: string;
  bugTag: string;
  accentHex: string;
  ringHex: string;
  logoUrl: string;
  introBgUrl: string;
  intermissionBgUrl: string;
  isSolo?: boolean;
}

const LEAGUE_PACKS: LeaguePackItem[] = [
  {
    id: 'hoopculture',
    name: 'Hoop Culture',
    short: 'HC',
    eyebrow: 'HOOP CULTURE NETWORK',
    bugTag: 'HOOP CULTURE LIVE',
    accentHex: '#e8430a',
    ringHex: '#ff6b1a',
    logoUrl: '/league-packs/hoopculture/logo.png',
    introBgUrl: '/league-packs/hoopculture/intro_bg.jpg',
    intermissionBgUrl: '/league-packs/hoopculture/intermission_bg.jpg',
    isSolo: true,
  },
  {
    id: 'afbl',
    name: 'AFBL',
    short: 'AFBL',
    eyebrow: 'OFFICIAL COLLAB',
    bugTag: 'AFBL × HOOP CULTURE',
    accentHex: '#f59e0b',
    ringHex: '#fbbf24',
    logoUrl: '/league-packs/afbl/logo.png',
    introBgUrl: '/league-packs/afbl/intro_bg.jpg',
    intermissionBgUrl: '/league-packs/afbl/intermission_bg.jpg',
  },
  {
    id: 'tnbl',
    name: 'TNBL',
    short: 'TNBL',
    eyebrow: 'OFFICIAL COLLAB',
    bugTag: 'HOOP CULTURE × TNBL',
    accentHex: '#e8430a',
    ringHex: '#fbbf24',
    logoUrl: '/league-packs/tnbl/logo.png',
    introBgUrl: '/league-packs/tnbl/intro_bg.jpg',
    intermissionBgUrl: '/league-packs/tnbl/intermission_bg.jpg',
  },
  {
    id: '6ixside',
    name: '6ix Side',
    short: '6IX',
    eyebrow: 'OFFICIAL COLLAB',
    bugTag: 'HOOP CULTURE × 6SIDE PBL',
    accentHex: '#facc15',
    ringHex: '#fde047',
    logoUrl: '/league-packs/6ixside/logo.png',
    introBgUrl: '/league-packs/6ixside/intro_bg.jpg',
    intermissionBgUrl: '/league-packs/6ixside/intermission_bg.jpg',
  },
];

const HERO_SCENES: { id: HeroSceneId; label: string; short: string; icon: React.ReactNode }[] = [
  { id: 'live', label: 'Live Game', short: 'Live', icon: <Radio size={12} /> },
  { id: 'starting', label: 'Starting Soon', short: 'Starting', icon: <Play size={12} /> },
  { id: 'guest', label: 'Guest Interview', short: 'Guest', icon: <Users size={12} /> },
  { id: 'intermission', label: 'Intermission', short: 'Break', icon: <Sparkles size={12} /> },
];

const PACK_SCENES: { id: PackSceneId; label: string }[] = [
  { id: 'intro', label: 'Intro' },
  { id: 'live', label: 'Live Game' },
  { id: 'intermission', label: 'Intermission' },
];

const OVERLAY_OPTIONS: { id: OverlayId; label: string }[] = [
  { id: 'stadium-pill', label: 'Stadium Pill' },
  { id: 'scorebug-2', label: 'Scorebug 2' },
  { id: 'lower-third', label: 'Lower Third' },
  { id: 'nbc-pro', label: 'NBC Pro' },
  { id: 'classic-nba', label: 'Classic NBA' },
  { id: 'off', label: 'Off' },
];

const SCREEN_TARGETS = [
  {
    id: 'iphone',
    title: 'iPhone (Portrait & Landscape)',
    tag: 'Handheld / Tripod',
    detail: 'Rear Court primary lens with 1-tap Front Cam switch and zero-freeze VU audio meters.',
    icon: Smartphone,
  },
  {
    id: 'fold',
    title: 'Samsung Galaxy Z Fold',
    tag: 'Unfolded Dual-Pane',
    detail: 'Adaptive court stage & controls, Rear Court / Front Cam routing, and live VU audio meters.',
    icon: Columns2,
  },
  {
    id: 'ipad',
    title: 'iPad Pro',
    tag: 'Courtside Console',
    detail: 'Full 5-dock studio deck, Apple Silicon 4K/2K H.264 rec, and zero-freeze VU audio meters.',
    icon: Tablet,
  },
  {
    id: 'desktop',
    title: 'Desktop Web',
    tag: 'Producer Desk',
    detail: 'Multi-scene switching, WebRTC guest greenroom, browser overlays, and live VU audio meters.',
    icon: Monitor,
  },
] as const;

const VU_HEIGHTS_LEFT = [42, 68, 86, 62, 74, 48, 90, 56];
const VU_HEIGHTS_RIGHT = [35, 58, 72, 82, 54, 66, 44, 78];

function VuMeterStrip({ label, bars, colorClass }: { label: string; bars: number[]; colorClass: string }) {
  return (
    <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-[#080605]/80 border border-white/10">
      <Volume2 size={10} className="text-[#a09080] shrink-0" />
      <span
        style={COND_STYLE}
        className="text-[9px] font-bold uppercase tracking-[1.2px] text-[#a09080] hidden sm:inline"
      >
        {label}
      </span>
      <div className="flex items-end gap-[2px] h-2.5" aria-hidden="true">
        {bars.map((h, i) => (
          <span
            key={i}
            className={`w-[2.5px] rounded-[1px] ${i >= 6 ? 'bg-[#fbbf24]' : colorClass} ${
              i % 2 === 0 ? 'animate-pulse' : ''
            }`}
            style={{ height: `${h}%` }}
          />
        ))}
      </div>
    </div>
  );
}

function ScoreboardOverlayGraphic({
  overlay,
  pack,
}: {
  overlay: OverlayId;
  pack: LeaguePackItem;
}) {
  if (overlay === 'off') return null;

  if (overlay === 'stadium-pill') {
    return (
      <div className="absolute inset-x-2 sm:inset-x-4 bottom-2.5 sm:bottom-3.5 flex justify-center pointer-events-none z-20">
        <div className="flex items-center gap-1.5 sm:gap-2.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-full bg-[#0a0806]/92 border border-white/15 backdrop-blur-md shadow-[0_10px_28px_rgba(0,0,0,0.75)] max-w-full">
          {/* Home Team */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <div className="w-5 h-5 sm:w-7 sm:h-7 rounded-full overflow-hidden border border-white/20 bg-[#1a1410] shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/overlays/home-thumb.png"
                alt="HAR"
                className="w-full h-full object-cover"
              />
            </div>
            <span
              style={COND_STYLE}
              className="text-[11px] sm:text-[13px] font-extrabold uppercase tracking-[1px] text-[#f2ede8]"
            >
              HAR
            </span>
            <span
              style={DISPLAY_STYLE}
              className="text-[16px] sm:text-[22px] leading-none text-white tabular-nums"
            >
              68
            </span>
          </div>

          {/* Center Clock & Pack Crest */}
          <div
            className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-0.5 sm:py-1 rounded-full bg-[#1a1410] border"
            style={{ borderColor: `${pack.ringHex}66` }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={pack.logoUrl}
              alt={pack.name}
              className="w-3.5 h-3.5 sm:w-4 sm:h-4 object-contain shrink-0"
            />
            <span
              style={COND_STYLE}
              className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[1px] text-[#fbbf24] tabular-nums whitespace-nowrap"
            >
              Q4 01:41
            </span>
            <span
              style={COND_STYLE}
              className="px-1.5 py-[1px] rounded-full bg-[#e8430a] text-white text-[9px] sm:text-[10px] font-extrabold tabular-nums"
            >
              :24
            </span>
          </div>

          {/* Away Team */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <span
              style={DISPLAY_STYLE}
              className="text-[16px] sm:text-[22px] leading-none text-white tabular-nums"
            >
              64
            </span>
            <span
              style={COND_STYLE}
              className="text-[11px] sm:text-[13px] font-extrabold uppercase tracking-[1px] text-[#f2ede8]"
            >
              PIN
            </span>
            <div className="w-5 h-5 sm:w-7 sm:h-7 rounded-full overflow-hidden border border-white/20 bg-[#1a1410] shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/overlays/away-thumb.png"
                alt="PIN"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (overlay === 'scorebug-2') {
    return (
      <div className="absolute left-2.5 sm:left-4 right-2.5 sm:right-auto bottom-2.5 sm:bottom-3.5 pointer-events-none z-20 flex justify-center sm:justify-start">
        <div className="flex items-stretch rounded-[6px] overflow-hidden border border-[#3a2818] bg-[#0b0907]/95 shadow-[0_12px_32px_rgba(0,0,0,0.8)] backdrop-blur-md">
          {/* Home Panel */}
          <div className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 bg-gradient-to-r from-[#24160e] to-[#120e0b] border-r border-white/10">
            <span className="w-1 h-5 sm:h-6 rounded-full" style={{ backgroundColor: pack.accentHex }} />
            <div className="leading-none">
              <div
                style={COND_STYLE}
                className="text-[11px] sm:text-[12px] font-extrabold uppercase tracking-[1px] text-[#f2ede8]"
              >
                HAR
              </div>
              <div className="flex gap-[2px] mt-0.5" aria-hidden="true">
                <span className="w-1.5 h-[3px] rounded-full bg-[#fbbf24]" />
                <span className="w-1.5 h-[3px] rounded-full bg-[#fbbf24]" />
                <span className="w-1.5 h-[3px] rounded-full bg-white/20" />
              </div>
            </div>
            <span
              style={DISPLAY_STYLE}
              className="text-[18px] sm:text-[23px] leading-none text-white tabular-nums pl-1"
            >
              68
            </span>
          </div>

          {/* Away Panel */}
          <div className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 bg-gradient-to-r from-[#12161d] to-[#120e0b] border-r border-white/10">
            <span className="w-1 h-5 sm:h-6 rounded-full bg-[#38bdf8]" />
            <div className="leading-none">
              <div
                style={COND_STYLE}
                className="text-[11px] sm:text-[12px] font-extrabold uppercase tracking-[1px] text-[#f2ede8]"
              >
                PIN
              </div>
              <div className="flex gap-[2px] mt-0.5" aria-hidden="true">
                <span className="w-1.5 h-[3px] rounded-full bg-[#fbbf24]" />
                <span className="w-1.5 h-[3px] rounded-full bg-[#fbbf24]" />
                <span className="w-1.5 h-[3px] rounded-full bg-[#fbbf24]" />
              </div>
            </div>
            <span
              style={DISPLAY_STYLE}
              className="text-[18px] sm:text-[23px] leading-none text-white tabular-nums pl-1"
            >
              64
            </span>
          </div>

          {/* Clock Panel */}
          <div className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 bg-[#080605]">
            <div className="text-center leading-tight">
              <div
                style={COND_STYLE}
                className="text-[9px] sm:text-[10px] font-extrabold uppercase tracking-[1.2px] text-[#a09080]"
              >
                Q4
              </div>
              <div
                style={COND_STYLE}
                className="text-[11px] sm:text-[13px] font-extrabold text-[#f2ede8] tabular-nums"
              >
                01:41
              </div>
            </div>
            <div
              className="px-1.5 sm:px-2 py-1 rounded-[3px] text-[10px] sm:text-[12px] font-extrabold tabular-nums text-[#080605]"
              style={{ ...COND_STYLE, backgroundColor: '#fbbf24' }}
            >
              :24
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (overlay === 'lower-third') {
    return (
      <div className="absolute inset-x-0 bottom-0 pointer-events-none z-20">
        <div
          className="h-[2px] w-full"
          style={{
            background: `linear-gradient(90deg, ${pack.accentHex}, #fbbf24, #38bdf8)`,
          }}
        />
        <div className="flex items-center justify-between gap-2 px-2.5 sm:px-5 py-1.5 sm:py-2 bg-[#0a0806]/95 border-t border-white/10 backdrop-blur-md">
          {/* Home Block */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            <div className="w-6 h-6 sm:w-8 sm:h-8 rounded overflow-hidden border border-white/15 bg-[#1a1410] shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/overlays/home-thumb.png" alt="HAR" className="w-full h-full object-cover" />
            </div>
            <div className="leading-none hidden sm:block">
              <div style={COND_STYLE} className="text-[10px] font-bold uppercase tracking-[1.4px] text-[#a09080]">
                Home • Bonus
              </div>
              <div style={COND_STYLE} className="text-[14px] font-extrabold uppercase tracking-[0.8px] text-[#f2ede8]">
                Harina
              </div>
            </div>
            <span style={COND_STYLE} className="sm:hidden text-[12px] font-extrabold uppercase text-[#f2ede8]">
              HAR
            </span>
            <span style={DISPLAY_STYLE} className="text-[18px] sm:text-[25px] leading-none text-white tabular-nums pl-1">
              68
            </span>
          </div>

          {/* Center Strip */}
          <div className="flex items-center gap-1.5 sm:gap-3 px-2 sm:px-3.5 py-1 rounded bg-[#14100d] border border-[#2a1e14] shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={pack.logoUrl} alt={pack.name} className="w-4 h-4 sm:w-5 sm:h-5 object-contain" />
            <div className="flex items-center gap-1.5 sm:gap-2 tabular-nums">
              <span style={COND_STYLE} className="text-[10px] sm:text-[12px] font-extrabold uppercase tracking-[1.2px] text-[#fbbf24]">
                Q4
              </span>
              <span style={COND_STYLE} className="text-[11px] sm:text-[13px] font-extrabold text-white">
                01:41
              </span>
              <span
                style={COND_STYLE}
                className="px-1.5 py-[1px] rounded bg-[#e8430a] text-[9px] sm:text-[10px] font-extrabold text-white"
              >
                :24
              </span>
            </div>
          </div>

          {/* Away Block */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            <span style={DISPLAY_STYLE} className="text-[18px] sm:text-[25px] leading-none text-white tabular-nums pr-1">
              64
            </span>
            <div className="leading-none text-right hidden sm:block">
              <div style={COND_STYLE} className="text-[10px] font-bold uppercase tracking-[1.4px] text-[#a09080]">
                Away • 3 Fouls
              </div>
              <div style={COND_STYLE} className="text-[14px] font-extrabold uppercase tracking-[0.8px] text-[#f2ede8]">
                Pintura
              </div>
            </div>
            <span style={COND_STYLE} className="sm:hidden text-[12px] font-extrabold uppercase text-[#f2ede8]">
              PIN
            </span>
            <div className="w-6 h-6 sm:w-8 sm:h-8 rounded overflow-hidden border border-white/15 bg-[#1a1410] shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/overlays/away-thumb.png" alt="PIN" className="w-full h-full object-cover" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (overlay === 'nbc-pro') {
    return (
      <>
        {/* Top-left compact bug */}
        <div className="absolute top-2.5 left-2.5 sm:top-3.5 sm:left-3.5 pointer-events-none z-20">
          <div className="w-[106px] sm:w-[132px] rounded-[5px] overflow-hidden border border-white/20 bg-[#0b0907]/92 backdrop-blur-md shadow-[0_10px_26px_rgba(0,0,0,0.75)]">
            <div
              className="flex items-center justify-between px-2 py-0.5 text-[9px] sm:text-[10px] font-extrabold uppercase tracking-[1.2px] text-[#080605]"
              style={{ ...COND_STYLE, backgroundColor: pack.ringHex }}
            >
              <span>{pack.short} PRO</span>
              <span className="tabular-nums">Q4 01:41</span>
            </div>
            <div className="divide-y divide-white/10">
              <div className="flex items-center justify-between px-2 py-1">
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-3.5 rounded-[1px]" style={{ backgroundColor: pack.accentHex }} />
                  <span style={COND_STYLE} className="text-[11px] sm:text-[13px] font-extrabold text-[#f2ede8]">
                    HAR
                  </span>
                </div>
                <span style={DISPLAY_STYLE} className="text-[14px] sm:text-[18px] leading-none text-white tabular-nums">
                  68
                </span>
              </div>
              <div className="flex items-center justify-between px-2 py-1">
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-3.5 rounded-[1px] bg-[#38bdf8]" />
                  <span style={COND_STYLE} className="text-[11px] sm:text-[13px] font-extrabold text-[#f2ede8]">
                    PIN
                  </span>
                </div>
                <span style={DISPLAY_STYLE} className="text-[14px] sm:text-[18px] leading-none text-white tabular-nums">
                  64
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom slim stats strip */}
        <div className="absolute inset-x-0 bottom-0 pointer-events-none z-20 bg-[#080605]/92 border-t border-white/15 backdrop-blur-md">
          <div
            style={COND_STYLE}
            className="flex items-center justify-between gap-3 px-2.5 sm:px-4 py-1 text-[9.5px] sm:text-[11px] font-bold uppercase tracking-[1.2px]"
          >
            <div className="flex items-center gap-2 min-w-0 truncate">
              <span className="px-1.5 py-[1px] rounded-[2px] bg-[#e8430a] text-white font-extrabold shrink-0">
                STATS
              </span>
              <span className="text-[#f2ede8] truncate">
                PTS LEADER: #7 SANTOS <span className="text-[#fbbf24]">24 PTS</span>
              </span>
            </div>
            <div className="hidden sm:flex items-center gap-3 text-[#a09080] shrink-0 tabular-nums">
              <span>3PT: 4/6</span>
              <span className="text-[#fbbf24] font-extrabold">SHOT CLOCK :24</span>
            </div>
            <span className="sm:hidden text-[#fbbf24] font-extrabold shrink-0 tabular-nums">:24</span>
          </div>
        </div>
      </>
    );
  }

  // classic-nba
  return (
    <div className="absolute right-2.5 sm:right-4 bottom-2.5 sm:bottom-3.5 pointer-events-none z-20">
      <div className="w-[144px] sm:w-[172px] rounded-[4px] overflow-hidden border border-[#fbbf24]/55 bg-[#090807]/95 shadow-[0_12px_30px_rgba(0,0,0,0.85)]">
        <div
          style={COND_STYLE}
          className="flex items-center justify-between px-2 py-[3px] bg-gradient-to-r from-[#1f170f] to-[#0f0c09] border-b border-[#fbbf24]/40 text-[9px] sm:text-[10px] font-extrabold uppercase tracking-[1.3px]"
        >
          <span className="text-[#fbbf24]">4TH • 01:41</span>
          <span className="px-1 rounded-[2px] bg-[#e8430a] text-white tabular-nums">:24</span>
        </div>
        <div className="flex items-center justify-between px-2 py-1 border-b border-white/10">
          <div className="flex items-center gap-1.5">
            <div className="w-4 h-4 rounded-sm overflow-hidden bg-[#1a1410] border border-white/15 shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/overlays/home-thumb.png" alt="HAR" className="w-full h-full object-cover" />
            </div>
            <span style={COND_STYLE} className="text-[11px] sm:text-[13px] font-extrabold text-[#f2ede8] tracking-[0.8px]">
              HAR
            </span>
            <span className="text-[8px] font-bold uppercase text-[#fbbf24] hidden sm:inline">B</span>
          </div>
          <span style={DISPLAY_STYLE} className="text-[16px] sm:text-[20px] leading-none text-white tabular-nums">
            68
          </span>
        </div>
        <div className="flex items-center justify-between px-2 py-1">
          <div className="flex items-center gap-1.5">
            <div className="w-4 h-4 rounded-sm overflow-hidden bg-[#1a1410] border border-white/15 shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/overlays/away-thumb.png" alt="PIN" className="w-full h-full object-cover" />
            </div>
            <span style={COND_STYLE} className="text-[11px] sm:text-[13px] font-extrabold text-[#f2ede8] tracking-[0.8px]">
              PIN
            </span>
            <span className="text-[8px] font-bold uppercase text-[#a09080] hidden sm:inline">F3</span>
          </div>
          <span style={DISPLAY_STYLE} className="text-[16px] sm:text-[20px] leading-none text-white tabular-nums">
            64
          </span>
        </div>
      </div>
    </div>
  );
}

export function HeroStudioPreviewCard() {
  const [activeScene, setActiveScene] = useState<HeroSceneId>('live');
  const hcPack = LEAGUE_PACKS[0];

  return (
    <aside
      aria-label="Hoop Culture Broadcast Studio Interactive Preview"
      className="bg-[#120e0b] border border-[#3a2818] rounded-[10px] overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.65)] flex flex-col w-full"
    >
      {/* Top Studio Chrome Strip */}
      <div className="flex items-center justify-between gap-2 px-2.5 sm:px-3.5 py-2 bg-[#080605] border-b border-[#2a1e14]">
        <div className="flex items-center gap-1.5 min-w-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/hc-live-app-icon.png"
            alt="Hoop Culture Broadcast Studio"
            className="w-6 h-6 rounded-[5px] object-cover border border-[#3a2818] shrink-0"
          />
          <span
            style={COND_STYLE}
            className="px-1.5 py-0.5 rounded bg-[#1a1410] border border-[#3a2818] text-[10px] font-extrabold uppercase tracking-[1px] text-[#fbbf24] shrink-0"
          >
            C1
          </span>
          <span
            style={COND_STYLE}
            className="hidden sm:inline-flex px-1.5 py-0.5 rounded bg-[#120e0b] border border-[#2a1e14] text-[10px] font-bold uppercase tracking-[1px] text-[#f2ede8]"
          >
            SCORE
          </span>
          <span
            style={COND_STYLE}
            className="hidden sm:inline-flex px-1.5 py-0.5 rounded bg-[#120e0b] border border-[#2a1e14] text-[10px] font-bold uppercase tracking-[1px] text-[#a09080]"
          >
            REPLAY
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span
            style={COND_STYLE}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#e53935]/15 border border-[#e53935]/45 text-[9.5px] sm:text-[10px] font-extrabold uppercase tracking-[1px] text-[#ff8a80] whitespace-nowrap tabular-nums"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#ef4444] animate-pulse" />
            REC 4K UHD
          </span>
          <span
            style={COND_STYLE}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] bg-gradient-to-r from-[#e8430a] to-[#ff6b1a] text-[9.5px] sm:text-[10px] font-extrabold uppercase tracking-[1.1px] text-white whitespace-nowrap"
          >
            GO LIVE
          </span>
          <span className="hidden md:inline-block font-mono text-[9.5px] text-[#a09080] tabular-nums whitespace-nowrap">
            1080p • 60
          </span>
        </div>
      </div>

      {/* Interactive 16:9 Broadcast Stage */}
      <div className="relative aspect-video bg-[#080605] overflow-hidden select-none">
        {activeScene === 'live' && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/league-packs/hoopculture/intermission_bg.jpg"
              alt="Hoop Culture Live Game hardwood broadcast view"
              className="w-full h-full object-cover scale-[1.03] brightness-[0.52] contrast-[1.08]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#080605]/85 via-transparent to-[#080605]/55 pointer-events-none" />

            {/* Top-left compact live bug */}
            <div className="absolute top-2.5 left-2.5 sm:top-3.5 sm:left-3.5 flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-full bg-[#080605]/85 border border-white/15 backdrop-blur-md">
              <span className="w-2 h-2 rounded-full bg-[#ef4444] animate-pulse shrink-0" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/hoop-culture-logo2.png"
                alt="Hoop Culture"
                className="w-3.5 h-3.5 sm:w-4 sm:h-4 object-contain shrink-0"
              />
              <span
                style={COND_STYLE}
                className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[1.4px] text-[#f2ede8] whitespace-nowrap"
              >
                LIVE • HOOP CULTURE
              </span>
            </div>

            {/* Top-right lens indicator */}
            <div className="hidden sm:flex absolute top-3.5 right-3.5 items-center gap-1.5 px-2 py-1 rounded bg-[#080605]/75 border border-white/10 font-mono text-[9.5px] text-[#a09080]">
              <Video size={10} className="text-[#10b981]" />
              <span>REAR COURT • 1.0×</span>
            </div>

            {/* Stadium Pill scoreboard */}
            <ScoreboardOverlayGraphic overlay="stadium-pill" pack={hcPack} />
          </>
        )}

        {activeScene === 'starting' && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/league-packs/hoopculture/intro_bg.jpg"
              alt="Hoop Culture Game Starting Soon backdrop"
              className="w-full h-full object-cover brightness-[0.45] contrast-[1.08]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#080605]/90 via-[#080605]/40 to-[#080605]/65 pointer-events-none" />

            <div className="absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
              <div className="flex items-center gap-2.5 sm:gap-3.5 mb-2.5 sm:mb-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/hoop-culture-logo2.png"
                  alt="Hoop Culture"
                  className="h-8 sm:h-11 w-auto object-contain drop-shadow-[0_4px_14px_rgba(0,0,0,0.8)]"
                />
                <span style={COND_STYLE} className="text-[14px] sm:text-[18px] font-bold text-[#fbbf24]">
                  ×
                </span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/league-packs/shared/ezj_logo.png"
                  alt="EZJ Media"
                  className="h-7 sm:h-10 w-auto object-contain drop-shadow-[0_4px_14px_rgba(0,0,0,0.8)]"
                />
              </div>

              <span
                style={COND_STYLE}
                className="text-[9.5px] sm:text-[11px] font-extrabold uppercase tracking-[2.4px] text-[#ff8c52] mb-1"
              >
                Championship Hardwood • Court 1
              </span>
              <h3
                style={DISPLAY_STYLE}
                className="text-[clamp(1.25rem,3.6vw,2.15rem)] leading-[0.98] uppercase tracking-[0.8px] text-[#f2ede8] drop-shadow-[0_6px_18px_rgba(0,0,0,0.85)]"
              >
                Game Starting Soon
              </h3>

              {/* Matchup Bar */}
              <div className="mt-3 sm:mt-4 inline-flex items-center gap-2.5 sm:gap-4 px-3.5 sm:px-5 py-1.5 sm:py-2 rounded-full bg-[#0c0907]/90 border border-[#3a2818] backdrop-blur-md shadow-[0_10px_26px_rgba(0,0,0,0.7)]">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/overlays/home-thumb.png"
                    alt="Harina"
                    className="w-5 h-5 sm:w-6 sm:h-6 rounded-full object-cover border border-white/20"
                  />
                  <span
                    style={COND_STYLE}
                    className="text-[11px] sm:text-[13px] font-extrabold uppercase tracking-[1.2px] text-[#f2ede8]"
                  >
                    HARINA
                  </span>
                </div>
                <span
                  style={COND_STYLE}
                  className="px-2 py-0.5 rounded-full bg-[#e8430a] text-white text-[9.5px] sm:text-[10.5px] font-extrabold uppercase tracking-[1px]"
                >
                  VS
                </span>
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <span
                    style={COND_STYLE}
                    className="text-[11px] sm:text-[13px] font-extrabold uppercase tracking-[1.2px] text-[#f2ede8]"
                  >
                    PINTURA
                  </span>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/overlays/away-thumb.png"
                    alt="Pintura"
                    className="w-5 h-5 sm:w-6 sm:h-6 rounded-full object-cover border border-white/20"
                  />
                </div>
              </div>
            </div>
          </>
        )}

        {activeScene === 'guest' && (
          <div className="relative w-full h-full bg-[#080605] p-2 sm:p-3 flex flex-col">
            {/* Two-way WebRTC Split */}
            <div className="flex-1 grid grid-cols-2 gap-2 sm:gap-2.5 min-h-0">
              {/* Host Front Cam */}
              <div className="relative rounded-md overflow-hidden border border-[#3a2818] bg-gradient-to-br from-[#1b120d] via-[#100b08] to-[#080605] flex items-center justify-center">
                <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-full border border-[#e8430a]/45 bg-[#e8430a]/10 flex items-center justify-center shadow-[0_0_28px_rgba(232,67,10,0.22)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/league-packs/shared/hc_logo.png"
                    alt="Host Feed"
                    className="w-8 h-8 sm:w-11 sm:h-11 object-contain"
                  />
                </div>
                <div className="absolute top-1.5 left-1.5 flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#080605]/85 border border-white/10">
                  <Mic size={9} className="text-[#10b981]" />
                  <span
                    style={COND_STYLE}
                    className="text-[8.5px] sm:text-[10px] font-extrabold uppercase tracking-[1px] text-[#f2ede8] whitespace-nowrap"
                  >
                    HOST • FRONT CAM
                  </span>
                </div>
                <div className="absolute bottom-1.5 left-1.5">
                  <VuMeterStrip label="MIC" bars={VU_HEIGHTS_LEFT} colorClass="bg-[#10b981]" />
                </div>
              </div>

              {/* Remote Guest */}
              <div className="relative rounded-md overflow-hidden border border-[#10b981]/35 bg-gradient-to-br from-[#0d1915] via-[#0a100e] to-[#080605] flex items-center justify-center">
                <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-full border border-[#10b981]/45 bg-[#10b981]/10 flex items-center justify-center shadow-[0_0_28px_rgba(16,185,129,0.18)]">
                  <Users size={22} className="text-[#10b981]" />
                </div>
                <div className="absolute top-1.5 left-1.5 flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#080605]/85 border border-[#10b981]/35">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10b981] animate-pulse" />
                  <span
                    style={COND_STYLE}
                    className="text-[8.5px] sm:text-[10px] font-extrabold uppercase tracking-[1px] text-[#6ee7b7] whitespace-nowrap"
                  >
                    GUEST • /guest
                  </span>
                </div>
                <div className="absolute bottom-1.5 right-1.5">
                  <VuMeterStrip label="RX" bars={VU_HEIGHTS_RIGHT} colorClass="bg-[#38bdf8]" />
                </div>
              </div>
            </div>

            {/* Compact Top-Right Score Pill */}
            <div className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#080605]/92 border border-[#fbbf24]/45 shadow-lg z-20">
              <span
                style={COND_STYLE}
                className="text-[9.5px] sm:text-[10.5px] font-extrabold uppercase tracking-[1px] text-[#f2ede8] tabular-nums"
              >
                HAR 68–64 PIN • <span className="text-[#fbbf24]">Q4</span>
              </span>
            </div>

            {/* Bottom Lower-Third */}
            <div className="mt-2 px-2.5 sm:px-3 py-1.5 rounded bg-[#120e0b] border border-[#2a1e14] border-l-[3px] border-l-[#e8430a] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/hoop-culture-logo2.png"
                  alt="Hoop Culture"
                  className="w-4 h-4 object-contain shrink-0"
                />
                <span
                  style={COND_STYLE}
                  className="text-[10px] sm:text-[12px] font-extrabold uppercase tracking-[1.4px] text-[#f2ede8] truncate"
                >
                  Intermission Guest Interview
                </span>
              </div>
              <span
                style={COND_STYLE}
                className="text-[9px] sm:text-[10px] font-bold uppercase tracking-[1.2px] text-[#10b981] whitespace-nowrap shrink-0"
              >
                WebRTC Live
              </span>
            </div>
          </div>
        )}

        {activeScene === 'intermission' && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/league-packs/hoopculture/intermission_bg.jpg"
              alt="Hoop Culture Intermission recap backdrop"
              className="w-full h-full object-cover brightness-[0.42] contrast-[1.08]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#080605]/92 via-[#080605]/45 to-[#080605]/65 pointer-events-none" />

            <div className="absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#e8430a]/20 border border-[#e8430a]/55 mb-2.5">
                <Sparkles size={11} className="text-[#fbbf24]" />
                <span
                  style={COND_STYLE}
                  className="text-[9.5px] sm:text-[10.5px] font-extrabold uppercase tracking-[1.5px] text-[#fbbf24]"
                >
                  Logo Stinger Transition
                </span>
              </div>

              <div className="w-full max-w-[330px] rounded-lg bg-[#0d0a08]/92 border border-[#3a2818] p-3 sm:p-4 backdrop-blur-md shadow-[0_14px_36px_rgba(0,0,0,0.8)]">
                <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-white/10">
                  <div className="flex items-center gap-1.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/hoop-culture-logo2.png"
                      alt="Hoop Culture"
                      className="w-4 h-4 object-contain"
                    />
                    <span
                      style={COND_STYLE}
                      className="text-[10px] font-extrabold uppercase tracking-[1.4px] text-[#a09080]"
                    >
                      Scoreboard Recap
                    </span>
                  </div>
                  <span
                    style={COND_STYLE}
                    className="text-[10px] font-extrabold uppercase tracking-[1.3px] text-[#fbbf24]"
                  >
                    Halftime
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="flex flex-col items-center gap-1 flex-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/overlays/home-thumb.png"
                      alt="Harina"
                      className="w-8 h-8 sm:w-10 sm:h-10 rounded-full object-cover border border-white/20"
                    />
                    <span
                      style={COND_STYLE}
                      className="text-[11px] font-extrabold uppercase tracking-[1px] text-[#f2ede8]"
                    >
                      HAR
                    </span>
                  </div>

                  <div className="text-center">
                    <div
                      style={DISPLAY_STYLE}
                      className="text-[28px] sm:text-[34px] leading-none text-white tabular-nums tracking-[1px]"
                    >
                      68–64
                    </div>
                    <span
                      style={COND_STYLE}
                      className="text-[9.5px] font-bold uppercase tracking-[1.5px] text-[#ff8c52]"
                    >
                      68–64 • Halftime
                    </span>
                  </div>

                  <div className="flex flex-col items-center gap-1 flex-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/overlays/away-thumb.png"
                      alt="Pintura"
                      className="w-8 h-8 sm:w-10 sm:h-10 rounded-full object-cover border border-white/20"
                    />
                    <span
                      style={COND_STYLE}
                      className="text-[11px] font-extrabold uppercase tracking-[1px] text-[#f2ede8]"
                    >
                      PIN
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* 4 Interactive Scene Switcher Tabs */}
      <div
        role="tablist"
        aria-label="Preview Studio Scenes"
        className="grid grid-cols-4 gap-1 p-1.5 bg-[#0b0806] border-t border-[#2a1e14]"
      >
        {HERO_SCENES.map((scene) => {
          const isActive = activeScene === scene.id;
          return (
            <button
              key={scene.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveScene(scene.id)}
              style={COND_STYLE}
              className={`inline-flex items-center justify-center gap-1 px-1.5 sm:px-2 py-2 rounded-[5px] text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.8px] sm:tracking-[1.1px] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#fbbf24] ${
                isActive
                  ? 'bg-gradient-to-r from-[#e8430a] to-[#ff6b1a] text-white shadow-[0_2px_10px_rgba(232,67,10,0.4)]'
                  : 'bg-[#120e0b] text-[#a09080] border border-[#2a1e14] hover:border-[#3a2818] hover:text-[#f2ede8]'
              }`}
            >
              <span className="shrink-0 hidden sm:inline-flex">{scene.icon}</span>
              <span className="hidden sm:inline truncate">{scene.label}</span>
              <span className="sm:hidden truncate">{scene.short}</span>
            </button>
          );
        })}
      </div>

      {/* Bottom 3-Perk Summary Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 border-t border-[#2a1e14] bg-[#100d0a]">
        {[
          { title: '4K UHD & 2K Rec', sub: 'Hardware H.264 up to 60 FPS' },
          { title: '2-Way Guest Call', sub: 'Live WebRTC Greenroom' },
          { title: '4 League Packs', sub: '+ Logo Stinger FX' },
        ].map((perk, idx) => (
          <div
            key={perk.title}
            className={`px-3 py-3 text-center ${
              idx < 2 ? 'border-b sm:border-b-0 sm:border-r border-[#2a1e14]' : ''
            }`}
          >
            <strong
              style={COND_STYLE}
              className="block text-[12px] font-extrabold uppercase tracking-[1.4px] text-[#f2ede8]"
            >
              {perk.title}
            </strong>
            <span className="block text-[11.5px] text-[#a09080] mt-0.5">{perk.sub}</span>
          </div>
        ))}
      </div>
    </aside>
  );
}

export function LeaguePacksShowcase() {
  const [selectedPackId, setSelectedPackId] = useState<PackId>('hoopculture');
  const [selectedOverlay, setSelectedOverlay] = useState<OverlayId>('stadium-pill');
  const [selectedScene, setSelectedScene] = useState<PackSceneId>('live');

  const activePack = LEAGUE_PACKS.find((p) => p.id === selectedPackId) ?? LEAGUE_PACKS[0];
  const stageBgUrl =
    selectedScene === 'intro' ? activePack.introBgUrl : activePack.intermissionBgUrl;

  return (
    <div className="w-full flex flex-col gap-4">
      {/* Control Deck: League Pack + Independent Scoreboard Overlay + Scene */}
      <div className="rounded-[10px] bg-[#120e0b] border border-[#2a1e14] p-3 sm:p-4 flex flex-col gap-3">
        {/* Row 1: League Pack Selector */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 shrink-0">
            <Layers size={14} className="text-[#e8430a]" />
            <span
              style={COND_STYLE}
              className="text-[11px] font-extrabold uppercase tracking-[2px] text-[#a09080]"
            >
              League Pack
            </span>
          </div>

          <div
            role="group"
            aria-label="Select League Brand Pack"
            className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full lg:w-auto"
          >
            {LEAGUE_PACKS.map((pack) => {
              const isSelected = pack.id === selectedPackId;
              return (
                <button
                  key={pack.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedPackId(pack.id)}
                  style={{
                    ...COND_STYLE,
                    borderColor: isSelected ? pack.ringHex : undefined,
                  }}
                  className={`flex items-center justify-center sm:justify-start gap-2 px-3 py-2 rounded-[6px] border text-[12px] font-extrabold uppercase tracking-[1.2px] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#fbbf24] ${
                    isSelected
                      ? 'bg-[#1a1410] text-[#f2ede8] shadow-[0_0_16px_rgba(232,67,10,0.22)]'
                      : 'bg-[#0c0907] border-[#2a1e14] text-[#a09080] hover:border-[#3a2818] hover:text-[#f2ede8]'
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={pack.logoUrl}
                    alt={`${pack.name} logo`}
                    className="w-5 h-5 object-contain shrink-0"
                  />
                  <span className="truncate">{pack.name}</span>
                  <span
                    className="w-2 h-2 rounded-full shrink-0 ml-auto hidden sm:inline-block"
                    style={{
                      backgroundColor: pack.accentHex,
                      opacity: isSelected ? 1 : 0.45,
                    }}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
        </div>

        <div className="h-px bg-[#2a1e14]" />

        {/* Row 2: Independent Scoreboard Overlay Selector + Scene Toggle */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 min-w-0">
            <div className="flex items-center gap-2 shrink-0">
              <SlidersHorizontal size={14} className="text-[#fbbf24]" />
              <span
                style={COND_STYLE}
                className="text-[11px] font-extrabold uppercase tracking-[2px] text-[#a09080] whitespace-nowrap"
              >
                Scoreboard Overlay
              </span>
              <span
                style={COND_STYLE}
                className="hidden sm:inline-flex px-1.5 py-[1px] rounded bg-[#1a1410] border border-[#3a2818] text-[9px] font-bold uppercase tracking-[1.2px] text-[#fbbf24]"
              >
                Independent
              </span>
            </div>

            <div
              role="group"
              aria-label="Select Scoreboard Overlay Style"
              className="flex flex-wrap items-center gap-1.5"
            >
              {OVERLAY_OPTIONS.map((opt) => {
                const isSelected = opt.id === selectedOverlay;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedOverlay(opt.id)}
                    style={COND_STYLE}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[5px] border text-[11px] font-extrabold uppercase tracking-[1px] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#fbbf24] ${
                      isSelected
                        ? opt.id === 'off'
                          ? 'bg-[#2a1e14] border-[#a09080] text-[#f2ede8]'
                          : 'bg-gradient-to-r from-[#e8430a] to-[#ff6b1a] border-[#ff6b1a] text-white'
                        : 'bg-[#0c0907] border-[#2a1e14] text-[#a09080] hover:border-[#3a2818] hover:text-[#f2ede8]'
                    }`}
                  >
                    {opt.id === 'off' && <EyeOff size={11} />}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scene Toggle */}
          <div className="flex items-center gap-2 shrink-0">
            <Tv size={13} className="text-[#10b981]" />
            <div
              role="tablist"
              aria-label="Preview Scene Mode"
              className="inline-flex items-center p-0.5 rounded-[6px] bg-[#080605] border border-[#2a1e14]"
            >
              {PACK_SCENES.map((scene) => {
                const isSelected = scene.id === selectedScene;
                return (
                  <button
                    key={scene.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setSelectedScene(scene.id)}
                    style={COND_STYLE}
                    className={`px-2.5 py-1 rounded-[4px] text-[10.5px] font-extrabold uppercase tracking-[1px] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#fbbf24] ${
                      isSelected
                        ? 'bg-[#1a1410] text-[#fbbf24] border border-[#3a2818]'
                        : 'text-[#a09080] border border-transparent hover:text-[#f2ede8]'
                    }`}
                  >
                    {scene.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 16:9 Live Broadcast Preview Stage */}
      <div className="w-full rounded-[10px] overflow-hidden border border-[#3a2818] bg-[#080605] shadow-[0_26px_70px_rgba(0,0,0,0.72)]">
        {/* Stage Status Bar */}
        <div className="flex items-center justify-between gap-2 px-3 sm:px-4 py-2 bg-[#0c0907] border-b border-[#2a1e14]">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: activePack.accentHex }}
            />
            <span
              style={COND_STYLE}
              className="text-[11px] font-extrabold uppercase tracking-[1.6px] text-[#f2ede8] truncate"
            >
              {activePack.bugTag}
            </span>
            <span className="hidden sm:inline text-[#3a2818]">|</span>
            <span
              style={COND_STYLE}
              className="hidden sm:inline text-[10.5px] font-bold uppercase tracking-[1.4px] text-[#a09080]"
            >
              Scene: {PACK_SCENES.find((s) => s.id === selectedScene)?.label}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              style={COND_STYLE}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#1a1410] border border-[#2a1e14] text-[10px] font-extrabold uppercase tracking-[1.2px] text-[#fbbf24]"
            >
              <CircleDot size={10} />
              {selectedOverlay === 'off'
                ? 'Overlay Off'
                : OVERLAY_OPTIONS.find((o) => o.id === selectedOverlay)?.label}
            </span>
          </div>
        </div>

        {/* Aspect-Video Frame */}
        <div className="relative aspect-video bg-[#080605] overflow-hidden select-none">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={stageBgUrl}
            alt={`${activePack.name} ${selectedScene} broadcast backdrop`}
            className={`w-full h-full object-cover transition-all duration-300 ${
              selectedScene === 'live'
                ? 'brightness-[0.58] contrast-[1.06]'
                : 'brightness-[0.44] contrast-[1.1]'
            }`}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#080605]/85 via-transparent to-[#080605]/55 pointer-events-none" />

          {/* Corner Program Bug (hidden when NBC Pro owns top-left) */}
          {selectedOverlay !== 'nbc-pro' && (
            <div className="absolute top-2.5 left-2.5 sm:top-4 sm:left-4 flex items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 py-1 rounded-full bg-[#080605]/88 border border-white/15 backdrop-blur-md z-10">
              <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#ef4444] animate-pulse shrink-0" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activePack.logoUrl}
                alt={activePack.name}
                className="w-4 h-4 sm:w-5 sm:h-5 object-contain shrink-0"
              />
              <span
                style={COND_STYLE}
                className="text-[9.5px] sm:text-[11px] font-extrabold uppercase tracking-[1.3px] text-[#f2ede8] whitespace-nowrap"
              >
                {activePack.bugTag}
              </span>
            </div>
          )}

          {/* Top-right VU Audio Monitor Pill */}
          <div className="absolute top-2.5 right-2.5 sm:top-4 sm:right-4 flex items-center gap-2 z-10">
            <VuMeterStrip label="PGM" bars={VU_HEIGHTS_LEFT} colorClass="bg-[#10b981]" />
          </div>

          {/* Scene-specific Center Artwork */}
          {selectedScene === 'intro' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center px-4 pb-12 sm:pb-16 text-center z-10 pointer-events-none">
              <div className="flex items-center gap-2.5 sm:gap-4 mb-2 sm:mb-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activePack.logoUrl}
                  alt={activePack.name}
                  className="h-9 sm:h-14 md:h-16 w-auto object-contain drop-shadow-[0_6px_18px_rgba(0,0,0,0.85)]"
                />
                {!activePack.isSolo && (
                  <>
                    <span
                      style={COND_STYLE}
                      className="text-[16px] sm:text-[22px] font-bold"
                      aria-hidden="true"
                    >
                      <span style={{ color: activePack.ringHex }}>×</span>
                    </span>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/league-packs/shared/hc_logo.png"
                      alt="Hoop Culture"
                      className="h-8 sm:h-12 md:h-14 w-auto object-contain drop-shadow-[0_6px_18px_rgba(0,0,0,0.85)]"
                    />
                  </>
                )}
                <span style={COND_STYLE} className="text-[12px] sm:text-[16px] font-bold text-[#a09080]">
                  •
                </span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/league-packs/shared/ezj_logo.png"
                  alt="EZJ Media"
                  className="h-7 sm:h-10 md:h-12 w-auto object-contain drop-shadow-[0_6px_18px_rgba(0,0,0,0.85)]"
                />
              </div>

              <span
                style={{ ...COND_STYLE, color: activePack.ringHex }}
                className="text-[10px] sm:text-[12px] font-extrabold uppercase tracking-[2.4px] mb-1"
              >
                {activePack.eyebrow}
              </span>
              <h3
                style={DISPLAY_STYLE}
                className="text-[clamp(1.25rem,3.6vw,2.65rem)] leading-[0.98] uppercase tracking-[0.8px] text-[#f2ede8] drop-shadow-[0_6px_20px_rgba(0,0,0,0.85)]"
              >
                Game Starting Soon
              </h3>
            </div>
          )}

          {selectedScene === 'intermission' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center px-4 pb-12 sm:pb-16 text-center z-10 pointer-events-none">
              <div
                className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#080605]/88 border mb-2.5"
                style={{ borderColor: `${activePack.ringHex}66` }}
              >
                <Sparkles size={11} style={{ color: activePack.ringHex }} />
                <span
                  style={{ ...COND_STYLE, color: activePack.ringHex }}
                  className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[1.8px]"
                >
                  Halftime • Intermission
                </span>
              </div>
              <div className="inline-flex items-center gap-4 sm:gap-6 px-5 sm:px-7 py-2.5 sm:py-3.5 rounded-xl bg-[#0c0907]/90 border border-[#3a2818] backdrop-blur-md shadow-[0_14px_40px_rgba(0,0,0,0.8)]">
                <div className="flex items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/overlays/home-thumb.png"
                    alt="HAR"
                    className="w-7 h-7 sm:w-9 sm:h-9 rounded-full object-cover border border-white/20"
                  />
                  <span style={COND_STYLE} className="text-[13px] sm:text-[16px] font-extrabold text-[#f2ede8]">
                    HAR
                  </span>
                </div>
                <span
                  style={DISPLAY_STYLE}
                  className="text-[24px] sm:text-[34px] leading-none text-white tabular-nums"
                >
                  68–64
                </span>
                <div className="flex items-center gap-2">
                  <span style={COND_STYLE} className="text-[13px] sm:text-[16px] font-extrabold text-[#f2ede8]">
                    PIN
                  </span>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/overlays/away-thumb.png"
                    alt="PIN"
                    className="w-7 h-7 sm:w-9 sm:h-9 rounded-full object-cover border border-white/20"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Subtle center live game readout when overlay is Off */}
          {selectedScene === 'live' && selectedOverlay === 'off' && (
            <div className="absolute inset-x-0 bottom-3.5 flex justify-center pointer-events-none z-10">
              <span
                style={COND_STYLE}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#080605]/80 border border-white/15 text-[10px] sm:text-[11px] font-bold uppercase tracking-[1.6px] text-[#a09080]"
              >
                <EyeOff size={11} />
                Clean Program Feed — Overlay Off
              </span>
            </div>
          )}

          {/* Independent Scoreboard Overlay Layer */}
          <ScoreboardOverlayGraphic overlay={selectedOverlay} pack={activePack} />
        </div>
      </div>

      {/* Built for Every Screen Strip */}
      <div className="pt-2">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="inline-flex items-center gap-2">
            <span className="w-[18px] h-[2px] bg-[#e8430a] inline-block" />
            <span
              style={COND_STYLE}
              className="text-[11.5px] font-extrabold uppercase tracking-[2.2px] text-[#ff6b1a]"
            >
              Built for Every Screen
            </span>
          </div>
          <span
            style={COND_STYLE}
            className="hidden sm:inline text-[11px] font-bold uppercase tracking-[1.6px] text-[#604838]"
          >
            Rear Court / Front Cam • Zero-Freeze VU Audio Meters
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {SCREEN_TARGETS.map((device) => {
            const Icon = device.icon;
            return (
              <div
                key={device.id}
                className="bg-[#120e0b] border border-[#2a1e14] hover:border-[#3a2818] rounded-lg p-4 flex flex-col gap-2 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="w-8 h-8 rounded-[6px] bg-[#1a1410] border border-[#3a2818] flex items-center justify-center text-[#ff6b1a]">
                    <Icon size={16} />
                  </span>
                  <span
                    style={COND_STYLE}
                    className="px-2 py-0.5 rounded-full bg-[#100d0a] border border-[#2a1e14] text-[9.5px] font-extrabold uppercase tracking-[1.2px] text-[#10b981] whitespace-nowrap"
                  >
                    {device.tag}
                  </span>
                </div>
                <h4
                  style={COND_STYLE}
                  className="text-[15.5px] font-extrabold uppercase tracking-[0.7px] text-[#f2ede8] leading-tight"
                >
                  {device.title}
                </h4>
                <p className="text-[12.5px] leading-[1.48] text-[#a09080]">{device.detail}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
