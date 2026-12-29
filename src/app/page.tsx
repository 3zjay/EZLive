'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import {
  Radio,
  Layers,
  MapPin,
  Users,
  ArrowRight,
  LogIn,
  LogOut,
  Smartphone,
  Download,
  Menu,
  X,
  Video,
  Check,
  ExternalLink,
  Film,
  MonitorSmartphone,
  ShieldCheck,
} from 'lucide-react';
import { APP_VERSION, APP_FULL_VERSION } from '@/constants/version';

const COURTS = [
  { id: 'court-1', name: 'Court 1 — Championship Hardwood', status: 'Live Ready', detail: 'Primary broadcast deck & main feed' },
  { id: 'court-2', name: 'Court 2 — North Gym', status: 'Standby', detail: 'Independent tablet & stream target' },
  { id: 'court-3', name: 'Court 3 — South Gym', status: 'Standby', detail: 'Independent tablet & stream target' },
  { id: 'court-4', name: 'Court 4 — Training Facility', status: 'Standby', detail: 'Scrimmage, clinic & practice deck' },
];

const DISPLAY_STYLE = { fontFamily: "'Anton', sans-serif" } as const;
const COND_STYLE = { fontFamily: "'Barlow Condensed', sans-serif" } as const;

export default function LandingPage() {
  const [leagueEmail, setLeagueEmail] = useState('');
  const [leaguePassword, setLeaguePassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const {
    user,
    profile,
    authError,
    clearAuthError,
    signInGoogle,
    signInFacebook,
    signInWithCredentials,
    signOut,
    updateAssignedCourt,
  } = useAuth();
  const [selectedCourt, setSelectedCourt] = useState(profile?.assignedCourt || COURTS[0].name);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  useEffect(() => {
    if (user && isAuthModalOpen) {
      setIsAuthModalOpen(false);
      window.location.href = '/studio';
    }
  }, [user, isAuthModalOpen]);

  const handleSelectCourt = async (courtName: string) => {
    setSelectedCourt(courtName);
    if (user) {
      await updateAssignedCourt(courtName);
    }
  };

  const activeCourtName = profile?.assignedCourt || selectedCourt;
  const fbConnected = Boolean(profile?.connectedAccounts?.facebook?.connected);
  const ytConnected = Boolean(profile?.connectedAccounts?.youtube?.connected);

  return (
    <div className="min-h-screen bg-[#080605] text-[#f2ede8] overflow-x-hidden selection:bg-[#e8430a] selection:text-white">
      {/* STICKY NAVIGATION */}
      <header className="sticky top-0 z-40 bg-[#080605]/95 backdrop-blur-md">
        <div className="max-w-[1220px] mx-auto px-4 sm:px-6 h-[68px] flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 shrink-0" aria-label="Hoop Culture Broadcast Studio Home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/hc-live-app-icon.png"
              alt="Hoop Culture Logo"
              className="h-10 w-auto rounded-lg object-contain"
            />
            <span
              style={COND_STYLE}
              className="px-2.5 py-1 rounded border border-[#3a2818] bg-[#1a1410] text-[11px] font-extrabold uppercase tracking-[2px] text-[#f2ede8] whitespace-nowrap"
            >
              Broadcast Studio
            </span>
            <span className="hidden sm:inline-block font-mono text-[10px] text-[#a09080] tabular-nums">
              v{APP_VERSION}
            </span>
          </Link>

          <nav className="hidden lg:flex items-center gap-6" aria-label="Primary Navigation">
            <a
              href="#studio-preview"
              style={COND_STYLE}
              className="text-[13px] font-bold uppercase tracking-[1.8px] text-[#a09080] hover:text-[#f2ede8] transition-colors whitespace-nowrap"
            >
              Studio &amp; Packs
            </a>
            <a
              href="#features"
              style={COND_STYLE}
              className="text-[13px] font-bold uppercase tracking-[1.8px] text-[#a09080] hover:text-[#f2ede8] transition-colors whitespace-nowrap"
            >
              Features
            </a>
            <a
              href="#courts"
              style={COND_STYLE}
              className="text-[13px] font-bold uppercase tracking-[1.8px] text-[#a09080] hover:text-[#f2ede8] transition-colors whitespace-nowrap"
            >
              Courts
            </a>
            <a
              href="#android"
              style={COND_STYLE}
              className="text-[13px] font-bold uppercase tracking-[1.8px] text-[#a09080] hover:text-[#f2ede8] transition-colors whitespace-nowrap"
            >
              Android App
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            {user ? (
              <>
                <div
                  title={user.displayName || 'Active Operator'}
                  className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded bg-[#1a1410] border border-[#3a2818] font-mono text-[11px] text-[#f2ede8] max-w-[168px]"
                >
                  <span className="w-2 h-2 rounded-full bg-[#10b981] shrink-0" />
                  <span className="truncate">{user.displayName || 'Operator'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => signOut()}
                  style={COND_STYLE}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[5px] border border-[#3a2818] bg-transparent hover:border-[#e53935] hover:text-[#ff8a80] text-[#a09080] text-[12px] font-bold uppercase tracking-[1.5px] transition-colors cursor-pointer"
                >
                  <LogOut size={13} />
                  <span>Sign Out</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setIsAuthModalOpen(true)}
                style={COND_STYLE}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[5px] border border-[#3a2818] bg-[#120e0b] hover:border-[#f2ede8] text-[#f2ede8] text-[13px] font-bold uppercase tracking-[1.6px] transition-colors cursor-pointer"
              >
                <LogIn size={13} />
                <span>Login</span>
              </button>
            )}

            <Link
              href="/studio"
              style={COND_STYLE}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[5px] bg-gradient-to-r from-[#e8430a] to-[#ff6b1a] hover:from-[#ff6b1a] hover:to-[#ff8c00] text-white text-[13px] font-extrabold uppercase tracking-[1.6px] transition-all whitespace-nowrap"
            >
              <span>{user ? 'Open Studio' : 'Launch Studio'}</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setIsMobileMenuOpen((v) => !v)}
            aria-label="Toggle Menu"
            aria-expanded={isMobileMenuOpen}
            className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-[5px] border border-[#3a2818] bg-[#1a1410] text-[#f2ede8] cursor-pointer"
          >
            {isMobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>

        {/* 2px Fire-Line Bottom Border */}
        <div className="h-[2px] w-full bg-gradient-to-r from-[#e8430a] via-[#ff6b1a] to-[#ff8c00]" />

        {/* Mobile Drawer */}
        {isMobileMenuOpen && (
          <div className="md:hidden border-b border-[#2a1e14] bg-[#0c0907] px-5 py-4 space-y-4">
            <nav className="flex flex-col gap-1" aria-label="Mobile Navigation">
              {[
                { href: '#studio-preview', label: 'Studio & Packs' },
                { href: '#features', label: 'Features' },
                { href: '#courts', label: 'Courts' },
                { href: '#android', label: 'Android App' },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  style={COND_STYLE}
                  className="px-2.5 py-2 rounded text-[15px] font-bold uppercase tracking-[2px] text-[#f2ede8] hover:bg-[#1a1410]"
                >
                  {item.label}
                </a>
              ))}
            </nav>
            <div className="flex flex-wrap gap-2 pt-2 border-t border-[#2a1e14]">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    signOut();
                  }}
                  style={COND_STYLE}
                  className="flex-1 px-4 py-2.5 rounded-[5px] border border-[#3a2818] text-[#a09080] text-[13px] font-bold uppercase tracking-[1.5px]"
                >
                  Sign Out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    setIsAuthModalOpen(true);
                  }}
                  style={COND_STYLE}
                  className="flex-1 px-4 py-2.5 rounded-[5px] border border-[#3a2818] bg-[#120e0b] text-[#f2ede8] text-[13px] font-bold uppercase tracking-[1.5px]"
                >
                  Login
                </button>
              )}
              <Link
                href="/studio"
                onClick={() => setIsMobileMenuOpen(false)}
                style={COND_STYLE}
                className="flex-1 text-center px-4 py-2.5 rounded-[5px] bg-gradient-to-r from-[#e8430a] to-[#ff6b1a] text-white text-[13px] font-extrabold uppercase tracking-[1.5px]"
              >
                Launch Studio →
              </Link>
            </div>
          </div>
        )}
      </header>

      <main>
        {/* EDITORIAL HERO */}
        <section className="relative border-b border-[#2a1e14] py-12 sm:py-16 lg:py-[72px]">
          <div className="max-w-[1220px] mx-auto px-4 sm:px-6">
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.06fr)_minmax(0,0.94fr)] gap-10 lg:gap-12 items-center">
              {/* Left Copy */}
              <div className="flex flex-col items-start">
                <div className="inline-flex items-center gap-2.5">
                  <span className="w-[22px] h-[2px] bg-[#e8430a] inline-block" />
                  <span
                    style={COND_STYLE}
                    className="text-[12px] font-extrabold uppercase tracking-[2.4px] text-[#ff6b1a]"
                  >
                    Hoop Culture™ Broadcast Studio
                  </span>
                </div>

                <h1
                  style={DISPLAY_STYLE}
                  className="mt-4 mb-5 text-[clamp(2.55rem,5.6vw,4.65rem)] leading-[0.96] tracking-[0.6px] uppercase text-[#f2ede8] font-normal"
                >
                  Broadcast Studio
                  <span className="block text-[#e8430a]">On Phone, Fold &amp; iPad</span>
                </h1>

                <p className="text-[15.5px] leading-[1.65] text-[#a09080] max-w-[540px] mb-7">
                  Walk into any gym with an iPhone, Galaxy Z Fold, Android phone, or iPad. Load official League Scene Packs, sync live Hoop Culture scoreboards, bring in two-way WebRTC guests, stream 1080p60 to Facebook or YouTube, and record locally in 4K UHD.
                </p>

                <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto mb-5">
                  <Link
                    href="/studio"
                    style={COND_STYLE}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-[5px] bg-gradient-to-r from-[#e8430a] to-[#ff6b1a] hover:from-[#ff6b1a] hover:to-[#ff8c00] text-white text-[14px] font-extrabold uppercase tracking-[1.6px] transition-all"
                  >
                    <Radio size={16} />
                    <span>Launch Broadcast Studio →</span>
                  </Link>

                  {!user ? (
                    <button
                      type="button"
                      onClick={() => setIsAuthModalOpen(true)}
                      style={COND_STYLE}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-[5px] border border-[#3a2818] bg-[#120e0b] hover:border-[#e8430a] text-[#f2ede8] text-[14px] font-bold uppercase tracking-[1.6px] transition-colors cursor-pointer"
                    >
                      <LogIn size={15} />
                      <span>Operator Sign In</span>
                    </button>
                  ) : (
                    <a
                      href="#android"
                      style={COND_STYLE}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-[5px] border border-[#3a2818] bg-[#120e0b] hover:border-[#e8430a] text-[#f2ede8] text-[14px] font-bold uppercase tracking-[1.6px] transition-colors"
                    >
                      <Smartphone size={15} />
                      <span>Download Android App</span>
                    </a>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-5 text-[13px] font-semibold">
                  <a
                    href="#studio-preview"
                    style={COND_STYLE}
                    className="uppercase tracking-[1.6px] text-[#a09080] hover:text-[#ff6b1a] transition-colors"
                  >
                    See Studio &amp; Packs ↓
                  </a>
                  <a
                    href="https://scoreboard.hoopculture.ca"
                    target="_blank"
                    rel="noreferrer"
                    style={COND_STYLE}
                    className="inline-flex items-center gap-1 uppercase tracking-[1.6px] text-[#a09080] hover:text-[#ff6b1a] transition-colors"
                  >
                    <span>Open Scoreboard Suite</span>
                    <ExternalLink size={12} />
                  </a>
                  <Link
                    href="/guest"
                    style={COND_STYLE}
                    className="uppercase tracking-[1.6px] text-[#a09080] hover:text-[#ff6b1a] transition-colors"
                  >
                    Guest Greenroom →
                  </Link>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-8 pt-5 border-t border-[#2a1e14] w-full">
                  {[
                    { val: '4K UHD', label: 'Up to 60 FPS Local Rec' },
                    { val: 'All Screens', label: 'iPhone, Fold & iPad' },
                    { val: '4 League Packs', label: '+ Logo Stinger FX' },
                    { val: '2-Way Guest', label: 'Live WebRTC Call' },
                  ].map((stat) => (
                    <div key={stat.val} className="flex flex-col gap-0.5">
                      <span
                        style={DISPLAY_STYLE}
                        className="text-[19px] leading-[1.05] tracking-[0.4px] text-[#f2ede8] tabular-nums whitespace-nowrap"
                      >
                        {stat.val}
                      </span>
                      <span
                        style={COND_STYLE}
                        className="text-[10.5px] font-bold uppercase tracking-[1.8px] text-[#604838]"
                      >
                        {stat.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right Hero Preview Card */}
              <aside
                aria-label="Hoop Culture Broadcast Studio Preview"
                className="bg-[#120e0b] border border-[#3a2818] rounded-[10px] overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.65)] flex flex-col"
              >
                <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#080605]/85 border-b border-[#2a1e14]">
                  <span
                    style={COND_STYLE}
                    className="text-[12px] font-extrabold uppercase tracking-[2px] text-[#f2ede8]"
                  >
                    Hoop Culture Broadcast Studio
                  </span>
                  <span
                    style={COND_STYLE}
                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-[#e8430a]/45 bg-[#e8430a]/15 text-[11px] font-extrabold uppercase tracking-[1.5px] text-[#ff8c52] whitespace-nowrap"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[#10b981]" />
                    4K UHD / 1080p Live
                  </span>
                </div>

                <div className="relative aspect-video bg-[#080605]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/promo-broadcast-studio.jpg"
                    alt="Hoop Culture Broadcast Studio running on iPad Pro, Samsung Galaxy Z Fold, and iPhone with Stadium Pill scoreboard, 4K UHD recording, 4 League Scene Packs, and 2-Way WebRTC Guest support"
                    className="w-full h-full object-cover block"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 border-t border-[#2a1e14] bg-[#100d0a]">
                  {[
                    { title: '4K UHD & 2K Rec', sub: 'Up to 60 FPS Local MP4' },
                    { title: '2-Way Guest Call', sub: 'Live WebRTC Greenroom' },
                    { title: '4 League Packs', sub: '+ Logo Stinger FX' },
                  ].map((perk, idx) => (
                    <div
                      key={perk.title}
                      className={`px-3 py-3.5 text-center ${
                        idx < 2 ? 'border-b sm:border-b-0 sm:border-r border-[#2a1e14]' : ''
                      }`}
                    >
                      <strong
                        style={COND_STYLE}
                        className="block text-[12px] font-extrabold uppercase tracking-[1.4px] text-[#f2ede8]"
                      >
                        {perk.title}
                      </strong>
                      <span className="block text-[12px] text-[#a09080] mt-0.5">{perk.sub}</span>
                    </div>
                  ))}
                </div>
              </aside>
            </div>

            {/* Active Operator Session Strip (Signed-In Only) */}
            {user && (
              <div className="mt-8 p-4 sm:px-5 rounded-lg bg-[#120e0b] border border-[#3a2818] border-l-[3px] border-l-[#e8430a] flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  {user.photoURL ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'Operator'}
                      className="w-11 h-11 rounded border border-[#ff6b1a] object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded bg-[#e8430a] text-white flex items-center justify-center font-bold text-base shrink-0">
                      {(user.displayName || 'O')[0].toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[15px] text-[#f2ede8] truncate">
                        {user.displayName}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-[#10b981]/15 border border-[#10b981]/35 text-[#10b981] font-mono text-[10px] uppercase tracking-wider">
                        Cloud Synced
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 mt-1 text-[12px] text-[#a09080]">
                      <span className="inline-flex items-center gap-1 text-[#ff6b1a] font-semibold">
                        <MapPin size={12} />
                        <span>{activeCourtName}</span>
                      </span>
                      <span className={fbConnected ? 'text-[#f2ede8]' : 'text-[#604838]'}>
                        Facebook: {profile?.connectedAccounts?.facebook?.selectedPageName || profile?.connectedAccounts?.facebook?.userName || (fbConnected ? 'Linked' : 'Not Linked')}
                      </span>
                      <span className={ytConnected ? 'text-[#f2ede8]' : 'text-[#604838]'}>
                        YouTube: {profile?.connectedAccounts?.youtube?.channelTitle || (ytConnected ? 'Linked' : 'Not Linked')}
                      </span>
                    </div>
                  </div>
                </div>

                <Link
                  href="/studio"
                  style={COND_STYLE}
                  className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-[5px] bg-[#e8430a] hover:bg-[#ff6b1a] text-white text-[13px] font-extrabold uppercase tracking-[1.6px] transition-colors shrink-0"
                >
                  <span>Enter Studio</span>
                  <ArrowRight size={14} />
                </Link>
              </div>
            )}
          </div>
        </section>

        {/* STUDIO CONSOLE & LEAGUE PACKS SHOWCASE */}
        <section id="studio-preview" className="bg-[#100d0a] border-b border-[#2a1e14] py-14 sm:py-16 lg:py-[72px]">
          <div className="max-w-[1220px] mx-auto px-4 sm:px-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-10 items-end mb-8">
              <div>
                <div className="inline-flex items-center gap-2.5 mb-2.5">
                  <span className="w-[22px] h-[2px] bg-[#e8430a] inline-block" />
                  <span
                    style={COND_STYLE}
                    className="text-[12px] font-extrabold uppercase tracking-[2.4px] text-[#ff6b1a]"
                  >
                    Studio Console &amp; League Packs
                  </span>
                </div>
                <h2
                  style={DISPLAY_STYLE}
                  className="text-[clamp(2rem,4vw,3rem)] leading-[1] uppercase text-[#f2ede8] font-normal"
                >
                  4 League Packs. 5 Scoreboards. Every Screen.
                </h2>
              </div>
              <p className="text-[15px] leading-[1.6] text-[#a09080] max-w-[560px] lg:justify-self-end">
                Switch scenes with the animated Hoop Culture Logo Stinger, change scoreboard overlays on the fly, and run the same responsive broadcast console on iPhone, Galaxy Z Fold, iPad, or desktop.
              </p>
            </div>

            <figure className="w-full rounded-[10px] overflow-hidden border border-[#3a2818] bg-[#080605] shadow-[0_26px_70px_rgba(0,0,0,0.72)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/broadcast-workflow-diagram.jpg"
                alt="Hoop Culture Broadcast Architecture diagram showing Courtside Inputs (Phone, Fold, iPad, Scoreboard Suite, WebRTC Guest), central Broadcast Studio Engine (4 League Scene Packs, 5 Live Scoreboard Overlays, Logo Stinger FX, Audio Mixer), and Live Outputs (Facebook/YouTube/RTMP Streaming, 4K UHD/2K Recording up to 60 FPS, 10s Slow-Mo Replay)"
                className="w-full h-auto block"
              />
            </figure>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
              {[
                {
                  step: 'Step 01',
                  title: 'Any Phone, Fold, or iPad',
                  copy: 'Responsive portrait & landscape switcher with Rear Court / Front Cam primary lens routing and 1x–5x zoom.',
                },
                {
                  step: 'Step 02',
                  title: 'Pick League Pack & Overlay',
                  copy: 'Choose Hoop Culture, AFBL, TNBL, or 6ix Side scenes and toggle Stadium Pill, Scorebug 2, Lower Third, NBC Pro, or Classic NBA independently.',
                },
                {
                  step: 'Step 03',
                  title: 'Go Live with 2-Way Guests',
                  copy: 'Pair your unified Hoop Culture login for auto scoreboard sync and invite commentators or post-game interviewees via /guest.',
                },
                {
                  step: 'Step 04',
                  title: 'Stream 1080p60 & Record 4K UHD',
                  copy: 'Broadcast to Facebook Live, YouTube, or Custom RTMP while saving hardware H.264 4K UHD / 2K QHD MP4s and 10s slow-mo replays locally.',
                },
              ].map((card) => (
                <article
                  key={card.step}
                  className="bg-[#120e0b] border border-[#2a1e14] hover:border-[#3a2818] rounded-lg p-5 sm:p-6 transition-colors"
                >
                  <span
                    style={COND_STYLE}
                    className="block text-[11px] font-extrabold uppercase tracking-[2.2px] text-[#e8430a] mb-1.5"
                  >
                    {card.step}
                  </span>
                  <h3
                    style={COND_STYLE}
                    className="text-[20px] font-extrabold uppercase tracking-[0.8px] text-[#f2ede8] mb-1.5"
                  >
                    {card.title}
                  </h3>
                  <p className="text-[14px] leading-[1.55] text-[#a09080]">{card.copy}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* MULTI-COURT TOURNAMENT SELECTOR */}
        <section id="courts" className="bg-[#080605] border-b border-[#2a1e14] py-14 sm:py-16 lg:py-[72px]">
          <div className="max-w-[1220px] mx-auto px-4 sm:px-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-10 items-end mb-8">
              <div>
                <div className="inline-flex items-center gap-2.5 mb-2.5">
                  <span className="w-[22px] h-[2px] bg-[#e8430a] inline-block" />
                  <span
                    style={COND_STYLE}
                    className="text-[12px] font-extrabold uppercase tracking-[2.4px] text-[#ff6b1a]"
                  >
                    Multi-Court Architecture
                  </span>
                </div>
                <h2
                  style={DISPLAY_STYLE}
                  className="text-[clamp(2rem,4vw,3rem)] leading-[1] uppercase text-[#f2ede8] font-normal"
                >
                  Multiple Courts. Independent Operators.
                </h2>
              </div>
              <p className="text-[15px] leading-[1.6] text-[#a09080] max-w-[560px] lg:justify-self-end">
                Running 4 games at the same time on tournament weekend? Assign each tablet to its own court profile with an isolated scoreboard feed and stream destination.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {COURTS.map((court) => {
                const isSelected = activeCourtName === court.name;
                return (
                  <div
                    key={court.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSelectCourt(court.name)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectCourt(court.name);
                      }
                    }}
                    className={`relative rounded-lg p-5 border transition-all cursor-pointer flex flex-col justify-between min-h-[168px] ${
                      isSelected
                        ? 'bg-[#1a1410] border-[#e8430a] shadow-[0_10px_30px_rgba(232,67,10,0.12)]'
                        : 'bg-[#120e0b] border-[#2a1e14] hover:border-[#3a2818]'
                    }`}
                  >
                    {isSelected && (
                      <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#e8430a] to-[#ff8c00] rounded-t-lg" />
                    )}

                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isSelected ? 'bg-[#10b981]' : 'bg-[#604838]'
                          }`}
                        />
                        <span
                          style={COND_STYLE}
                          className={`text-[10.5px] font-extrabold uppercase tracking-[1.6px] ${
                            isSelected ? 'text-[#10b981]' : 'text-[#a09080]'
                          }`}
                        >
                          {court.status}
                        </span>
                      </div>

                      <h3
                        style={COND_STYLE}
                        className="text-[19px] font-extrabold uppercase tracking-[0.5px] text-[#f2ede8] leading-[1.15]"
                      >
                        {court.name}
                      </h3>
                      <p className="text-[13px] text-[#a09080] mt-1.5 leading-[1.45]">
                        {court.detail}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-[#2a1e14] flex items-center justify-between gap-2 text-[12px]">
                      <span
                        style={COND_STYLE}
                        className={`inline-flex items-center gap-1 uppercase font-bold tracking-[1.2px] ${
                          isSelected ? 'text-[#ff6b1a]' : 'text-[#604838]'
                        }`}
                      >
                        {isSelected ? (
                          <>
                            <Check size={13} />
                            <span>Selected</span>
                          </>
                        ) : (
                          <span>Select Court</span>
                        )}
                      </span>
                      <Link
                        href="/studio"
                        onClick={(e) => e.stopPropagation()}
                        style={COND_STYLE}
                        className="uppercase font-extrabold tracking-[1.3px] text-[#ff6b1a] hover:text-white transition-colors"
                      >
                        Open →
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ASYMMETRIC BENTO FEATURE GRID */}
        <section id="features" className="bg-[#100d0a] border-b border-[#2a1e14] py-14 sm:py-16 lg:py-[72px]">
          <div className="max-w-[1220px] mx-auto px-4 sm:px-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-10 items-end mb-8">
              <div>
                <div className="inline-flex items-center gap-2.5 mb-2.5">
                  <span className="w-[22px] h-[2px] bg-[#e8430a] inline-block" />
                  <span
                    style={COND_STYLE}
                    className="text-[12px] font-extrabold uppercase tracking-[2.4px] text-[#ff6b1a]"
                  >
                    Built for Live Game Days
                  </span>
                </div>
                <h2
                  style={DISPLAY_STYLE}
                  className="text-[clamp(2rem,4vw,3rem)] leading-[1] uppercase text-[#f2ede8] font-normal"
                >
                  Everything You Need Courtside
                </h2>
              </div>
              <p className="text-[15px] leading-[1.6] text-[#a09080] max-w-[560px] lg:justify-self-end">
                Replaces the heavy laptop, HDMI capture card, and tangled cables with a single tablet-first broadcast engine tuned for basketball gyms.
              </p>
            </div>

            <div className="grid grid-cols-12 gap-4">
              {/* 01 */}
              <article className="col-span-12 lg:col-span-7 bg-[#120e0b] border border-[#2a1e14] hover:border-[#3a2818] rounded-lg p-6 flex flex-col justify-between gap-4 transition-colors">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="w-10 h-10 rounded-[5px] bg-[#1a1410] border border-[#3a2818] text-[#ff6b1a] inline-flex items-center justify-center">
                      <Film size={18} />
                    </span>
                    <span className="font-mono text-[12px] text-[#604838]">01</span>
                  </div>
                  <h3
                    style={COND_STYLE}
                    className="text-[22px] font-extrabold uppercase tracking-[0.6px] text-[#f2ede8] mb-2"
                  >
                    4K UHD &amp; 2K QHD Hardware Recording (Up to 60 FPS)
                  </h3>
                  <p className="text-[14px] leading-[1.6] text-[#a09080]">
                    Hardware H.264 High Profile Level 5.2 local recording at 3840×2160 or 2560×1440 while preview stays fast at 1080p60, with custom save folder picker, zero-delay A/V sync (0–600ms), Android Downloads/Share export, in-studio playback preview, and 10s Slow-Mo Replay.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2.5 py-1 rounded border border-[#3a2818] bg-[#080605] font-mono text-[11px] text-[#fbbf24]">
                    H.264 High L5.2
                  </span>
                  <span className="px-2.5 py-1 rounded border border-[#2a1e14] bg-[#080605] font-mono text-[11px] text-[#a09080]">
                    0–600ms Lip-Sync
                  </span>
                  <span className="px-2.5 py-1 rounded border border-[#2a1e14] bg-[#080605] font-mono text-[11px] text-[#a09080]">
                    10s Slow-Mo Buffer
                  </span>
                </div>
              </article>

              {/* 02 */}
              <article className="col-span-12 lg:col-span-5 bg-[#120e0b] border border-[#2a1e14] hover:border-[#3a2818] rounded-lg p-6 flex flex-col justify-between gap-4 transition-colors">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="w-10 h-10 rounded-[5px] bg-[#1a1410] border border-[#3a2818] text-[#ff6b1a] inline-flex items-center justify-center">
                      <MonitorSmartphone size={18} />
                    </span>
                    <span className="font-mono text-[12px] text-[#604838]">02</span>
                  </div>
                  <h3
                    style={COND_STYLE}
                    className="text-[22px] font-extrabold uppercase tracking-[0.6px] text-[#f2ede8] mb-2"
                  >
                    iPhone, Android, Fold &amp; iPad Switcher
                  </h3>
                  <p className="text-[14px] leading-[1.6] text-[#a09080]">
                    Unified courtside broadcast console built for portrait/landscape phones, Galaxy Z Fold, and iPad Pro with Rear Court / Front Cam primary lens switching, color grading, and zero-freeze hardware VU meters.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2.5 py-1 rounded border border-[#2a1e14] bg-[#080605] font-mono text-[11px] text-[#a09080]">
                    Rear / Front Lens Routing
                  </span>
                  <span className="px-2.5 py-1 rounded border border-[#2a1e14] bg-[#080605] font-mono text-[11px] text-[#a09080]">
                    Zero-Freeze VU
                  </span>
                </div>
              </article>

              {/* 03 */}
              <article className="col-span-12 lg:col-span-5 bg-[#120e0b] border border-[#2a1e14] hover:border-[#3a2818] rounded-lg p-6 flex flex-col justify-between gap-4 transition-colors">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="w-10 h-10 rounded-[5px] bg-[#1a1410] border border-[#3a2818] text-[#ff6b1a] inline-flex items-center justify-center">
                      <Layers size={18} />
                    </span>
                    <span className="font-mono text-[12px] text-[#604838]">03</span>
                  </div>
                  <h3
                    style={COND_STYLE}
                    className="text-[22px] font-extrabold uppercase tracking-[0.6px] text-[#f2ede8] mb-2"
                  >
                    4 League Scene Packs &amp; Logo Stinger
                  </h3>
                  <p className="text-[14px] leading-[1.6] text-[#a09080]">
                    Official packs for Hoop Culture, AFBL, TNBL, and 6ix Side featuring Game Starting Soon, Intermission, Front Cam Interview, and Live Game scenes connected by the Hoop Culture Logo Stinger transition.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2.5 py-1 rounded border border-[#3a2818] bg-[#080605] font-mono text-[11px] text-[#fbbf24]">
                    HC · AFBL · TNBL · 6ix
                  </span>
                  <span className="px-2.5 py-1 rounded border border-[#2a1e14] bg-[#080605] font-mono text-[11px] text-[#a09080]">
                    Logo Stinger FX
                  </span>
                </div>
              </article>

              {/* 04 */}
              <article className="col-span-12 lg:col-span-7 bg-[#120e0b] border border-[#2a1e14] hover:border-[#3a2818] rounded-lg p-6 flex flex-col justify-between gap-4 transition-colors">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="w-10 h-10 rounded-[5px] bg-[#1a1410] border border-[#3a2818] text-[#ff6b1a] inline-flex items-center justify-center">
                      <Users size={18} />
                    </span>
                    <span className="font-mono text-[12px] text-[#604838]">04</span>
                  </div>
                  <h3
                    style={COND_STYLE}
                    className="text-[22px] font-extrabold uppercase tracking-[0.6px] text-[#f2ede8] mb-2"
                  >
                    Live Two-Way WebRTC Guest Greenroom
                  </h3>
                  <p className="text-[14px] leading-[1.6] text-[#a09080]">
                    Share a 1-tap /guest link for remote commentators or halftime interviews. Guests see the live host video feed with FaceTime-style self-view PiP and mic/camera selectors while you control Full, Split, or PiP layouts and mix live audio.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href="/guest"
                    className="px-2.5 py-1 rounded border border-[#3a2818] bg-[#080605] hover:border-[#e8430a] font-mono text-[11px] text-[#ff6b1a] transition-colors"
                  >
                    /guest Greenroom →
                  </Link>
                  <span className="px-2.5 py-1 rounded border border-[#2a1e14] bg-[#080605] font-mono text-[11px] text-[#a09080]">
                    Full / Split / PiP
                  </span>
                </div>
              </article>

              {/* 05 */}
              <article className="col-span-12 lg:col-span-6 bg-[#120e0b] border border-[#2a1e14] hover:border-[#3a2818] rounded-lg p-6 flex flex-col justify-between gap-4 transition-colors">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="w-10 h-10 rounded-[5px] bg-[#1a1410] border border-[#3a2818] text-[#ff6b1a] inline-flex items-center justify-center">
                      <ShieldCheck size={18} />
                    </span>
                    <span className="font-mono text-[12px] text-[#604838]">05</span>
                  </div>
                  <h3
                    style={COND_STYLE}
                    className="text-[22px] font-extrabold uppercase tracking-[0.6px] text-[#f2ede8] mb-2"
                  >
                    Unified Login &amp; 5 Scoreboard Overlays
                  </h3>
                  <p className="text-[14px] leading-[1.6] text-[#a09080]">
                    One Google, Facebook, or League account connects Broadcast Studio, Scoreboard Suite, Commissioner Engine, and Media Hub — auto-pairing live clocks, fouls, and 24s shot clocks across 5 switchable broadcast overlays.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href="https://scoreboard.hoopculture.ca"
                    target="_blank"
                    rel="noreferrer"
                    className="px-2.5 py-1 rounded border border-[#3a2818] bg-[#080605] hover:border-[#e8430a] font-mono text-[11px] text-[#ff6b1a] transition-colors"
                  >
                    scoreboard.hoopculture.ca ↗
                  </a>
                  <span className="px-2.5 py-1 rounded border border-[#2a1e14] bg-[#080605] font-mono text-[11px] text-[#a09080]">
                    5 Live Overlays
                  </span>
                </div>
              </article>

              {/* 06 */}
              <article className="col-span-12 lg:col-span-6 bg-[#120e0b] border border-[#2a1e14] hover:border-[#3a2818] rounded-lg p-6 flex flex-col justify-between gap-4 transition-colors">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="w-10 h-10 rounded-[5px] bg-[#1a1410] border border-[#3a2818] text-[#ff6b1a] inline-flex items-center justify-center">
                      <Radio size={18} />
                    </span>
                    <span className="font-mono text-[12px] text-[#604838]">06</span>
                  </div>
                  <h3
                    style={COND_STYLE}
                    className="text-[22px] font-extrabold uppercase tracking-[0.6px] text-[#f2ede8] mb-2"
                  >
                    Facebook Live, YouTube &amp; Custom RTMP
                  </h3>
                  <p className="text-[14px] leading-[1.6] text-[#a09080]">
                    Auto-discover managed Facebook Pages, provision reusable 1080p60 YouTube keys, or push Custom RTMP across 4 independent courts with always-on Screen Wake Lock.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2.5 py-1 rounded border border-[#10b981]/30 bg-[#10b981]/10 font-mono text-[11px] text-[#10b981]">
                    Facebook Live
                  </span>
                  <span className="px-2.5 py-1 rounded border border-[#2a1e14] bg-[#080605] font-mono text-[11px] text-[#a09080]">
                    YouTube Live
                  </span>
                  <span className="px-2.5 py-1 rounded border border-[#2a1e14] bg-[#080605] font-mono text-[11px] text-[#a09080]">
                    Screen Wake Lock
                  </span>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* NATIVE ANDROID APP & ECOSYSTEM STRIP */}
        <section id="android" className="bg-[#080605] py-14 sm:py-16">
          <div className="max-w-[1220px] mx-auto px-4 sm:px-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Android App Card */}
              <article className="bg-gradient-to-br from-[#16100c] to-[#120e0b] border border-[#3a2818] border-l-[3px] border-l-[#e8430a] rounded-lg p-6 flex flex-col items-start gap-3">
                <div className="flex items-center gap-2.5">
                  <span
                    style={COND_STYLE}
                    className="text-[11px] font-extrabold uppercase tracking-[2px] text-[#ff6b1a]"
                  >
                    Native Android App
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#10b981]/15 border border-[#10b981]/35 font-mono text-[10px] text-[#10b981]">
                    {APP_FULL_VERSION}
                  </span>
                </div>
                <h3
                  style={COND_STYLE}
                  className="text-[24px] font-extrabold uppercase tracking-[0.5px] text-[#f2ede8] leading-[1.1]"
                >
                  Galaxy Z Fold &amp; Android Hardware Studio
                </h3>
                <p className="text-[14px] leading-[1.6] text-[#a09080]">
                  Optimized for Samsung Galaxy Z Fold, Android phones, and tablets with native RTMP hardware encoding, rock-solid camera controls, and direct Android Downloads saving via our native MediaStore bridge &amp; Web Share.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href="/api/download/apk"
                    style={COND_STYLE}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[5px] bg-gradient-to-r from-[#e8430a] to-[#ff6b1a] hover:from-[#ff6b1a] hover:to-[#ff8c00] text-white text-[13px] font-extrabold uppercase tracking-[1.5px] transition-all"
                  >
                    <Download size={15} />
                    <span>Download Android App</span>
                  </a>
                  <a
                    href="https://github.com/3zjay/EZLive/releases/tag/latest-apk"
                    target="_blank"
                    rel="noreferrer"
                    className="text-[12px] text-[#a09080] hover:text-[#f2ede8] underline"
                  >
                    GitHub Release Mirror ↗
                  </a>
                  <a
                    href="https://github.com/3zjay/EZLive/releases"
                    target="_blank"
                    rel="noreferrer"
                    className="text-[12px] text-[#a09080] hover:text-[#f2ede8] underline"
                  >
                    All Releases
                  </a>
                </div>
              </article>

              {/* Scoreboard Ecosystem Card */}
              <article className="bg-gradient-to-br from-[#16100c] to-[#120e0b] border border-[#3a2818] border-l-[3px] border-l-[#fbbf24] rounded-lg p-6 flex flex-col items-start gap-3">
                <span
                  style={COND_STYLE}
                  className="text-[11px] font-extrabold uppercase tracking-[2px] text-[#fbbf24]"
                >
                  Hoop Culture Ecosystem
                </span>
                <h3
                  style={COND_STYLE}
                  className="text-[24px] font-extrabold uppercase tracking-[0.5px] text-[#f2ede8] leading-[1.1]"
                >
                  Unified Commissioner Login
                </h3>
                <p className="text-[14px] leading-[1.6] text-[#a09080]">
                  One sign-in connects Broadcast Studio across{' '}
                  <a href="https://scoreboard.hoopculture.ca" target="_blank" rel="noreferrer" className="text-[#f2ede8] underline hover:text-[#fbbf24]">
                    scoreboard.hoopculture.ca
                  </a>
                  ,{' '}
                  <a href="https://engine.hoopculture.ca" target="_blank" rel="noreferrer" className="text-[#f2ede8] underline hover:text-[#fbbf24]">
                    engine.hoopculture.ca
                  </a>
                  ,{' '}
                  <a href="https://media.hoopculture.ca" target="_blank" rel="noreferrer" className="text-[#f2ede8] underline hover:text-[#fbbf24]">
                    media.hoopculture.ca
                  </a>
                  , and{' '}
                  <a href="https://hoopculture.ca" target="_blank" rel="noreferrer" className="text-[#f2ede8] underline hover:text-[#fbbf24]">
                    hoopculture.ca
                  </a>
                  {' '}— keeping rosters, live clocks, fouls, and 24-second resets synced automatically.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href="https://scoreboard.hoopculture.ca"
                    target="_blank"
                    rel="noreferrer"
                    style={COND_STYLE}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[5px] border border-[#3a2818] bg-[#1a1410] hover:border-[#fbbf24] text-[#f2ede8] text-[13px] font-bold uppercase tracking-[1.5px] transition-colors"
                  >
                    <Video size={15} />
                    <span>Open scoreboard.hoopculture.ca ↗</span>
                  </a>
                </div>
              </article>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="border-t-[3px] border-[#e8430a] bg-[#0a0705] py-10 px-4 sm:px-6">
        <div className="max-w-[1220px] mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-7 border-b border-[#2a1e14]">
            <div className="flex items-center gap-3.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/hc-live-app-icon.png"
                alt="Hoop Culture Logo"
                className="h-10 w-auto rounded-lg object-contain"
              />
              <div>
                <div
                  style={COND_STYLE}
                  className="text-[17px] font-extrabold uppercase tracking-[1.2px] text-[#f2ede8] leading-none"
                >
                  Hoop Culture™ Broadcast Studio
                </div>
                <div className="text-[12px] text-[#a09080] mt-1">
                  Courtside Tablet Broadcast &amp; Production Engine
                </div>
              </div>
            </div>

            <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-[#a09080]" aria-label="Hoop Culture Ecosystem">
              <a href="https://hoopculture.ca" target="_blank" rel="noreferrer" className="hover:text-[#f2ede8] transition-colors">
                hoopculture.ca
              </a>
              <a href="https://media.hoopculture.ca" target="_blank" rel="noreferrer" className="hover:text-[#f2ede8] transition-colors">
                media.hoopculture.ca
              </a>
              <a href="https://engine.hoopculture.ca" target="_blank" rel="noreferrer" className="hover:text-[#f2ede8] transition-colors">
                engine.hoopculture.ca
              </a>
              <a href="https://scoreboard.hoopculture.ca" target="_blank" rel="noreferrer" className="hover:text-[#f2ede8] transition-colors">
                scoreboard.hoopculture.ca
              </a>
              <Link href="/studio" className="text-[#ff6b1a] font-semibold hover:text-white transition-colors">
                Studio Console →
              </Link>
            </nav>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-5 text-[12px] text-[#604838]">
            <span>© 2026 Hoop Culture™. All rights reserved.</span>
            <span>
              4K UHD Recording · Phone, Fold &amp; iPad · Multi-Court Sync ·{' '}
              {user ? (
                <Link href="/studio" className="text-[#a09080] hover:text-[#f2ede8] underline">
                  Open Studio
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsAuthModalOpen(true)}
                  className="text-[#a09080] hover:text-[#f2ede8] underline cursor-pointer"
                >
                  Operator Login
                </button>
              )}
            </span>
          </div>
        </div>
      </footer>

      {/* OPERATOR AUTH MODAL */}
      {isAuthModalOpen && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="relative bg-[#120e0b] border border-[#3a2818] rounded-[10px] max-w-sm w-full p-6 text-center shadow-2xl overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#e8430a] via-[#ff6b1a] to-[#ff8c00]" />

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/hc-live-app-icon.png"
              alt="Hoop Culture"
              className="h-14 w-auto rounded-xl object-contain mx-auto mb-3"
            />
            <h3
              style={DISPLAY_STYLE}
              className="text-[24px] text-[#f2ede8] uppercase tracking-[0.6px] leading-none"
            >
              Operator Sign In
            </h3>
            <div
              style={COND_STYLE}
              className="text-[11px] font-extrabold text-[#ff6b1a] uppercase tracking-[2px] mt-1.5 mb-4"
            >
              Hoop Culture Broadcast Studio
            </div>

            {authError && (
              <div className="p-3 bg-[#e53935]/15 border border-[#e53935]/45 rounded-[5px] text-left text-xs text-red-200 mb-4">
                <p className="font-semibold">{authError}</p>
              </div>
            )}

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={async () => {
                  try {
                    const u = await signInGoogle();
                    if (u) {
                      setIsAuthModalOpen(false);
                      window.location.href = '/studio';
                    }
                  } catch {
                    // handled by authError
                  }
                }}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-white text-slate-900 rounded-[5px] font-bold text-xs hover:bg-slate-100 transition cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
                <span>Continue with Google</span>
              </button>

              <button
                type="button"
                onClick={async () => {
                  try {
                    const u = await signInFacebook();
                    if (u) {
                      setIsAuthModalOpen(false);
                      window.location.href = '/studio';
                    }
                  } catch {
                    // handled by authError
                  }
                }}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-[#1877F2] text-white rounded-[5px] font-bold text-xs hover:bg-[#166fe5] transition cursor-pointer"
              >
                <svg className="w-4 h-4 fill-white" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                </svg>
                <span>Continue with Facebook</span>
              </button>
            </div>

            <div className="flex items-center my-4">
              <div className="flex-1 border-b border-[#2a1e14]" />
              <span
                style={COND_STYLE}
                className="px-3 text-[10px] uppercase font-bold text-[#604838] tracking-[1.6px]"
              >
                or league credentials
              </span>
              <div className="flex-1 border-b border-[#2a1e14]" />
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setIsSubmitting(true);
                try {
                  const u = await signInWithCredentials(leagueEmail, leaguePassword);
                  if (u) {
                    setIsAuthModalOpen(false);
                    window.location.href = '/studio';
                  }
                } catch {
                  // handled by authError
                } finally {
                  setIsSubmitting(false);
                }
              }}
              className="space-y-3 text-left"
            >
              <div>
                <label
                  style={COND_STYLE}
                  className="block text-[11px] font-bold text-[#a09080] mb-1 uppercase tracking-[1.4px]"
                >
                  League Email
                </label>
                <input
                  type="email"
                  required
                  value={leagueEmail}
                  onChange={(e) => setLeagueEmail(e.target.value)}
                  placeholder="operator@hoopculture.ca"
                  className="w-full bg-[#080605] border border-[#3a2818] rounded-[5px] px-3 py-2 text-xs text-[#f2ede8] focus:outline-none focus:border-[#e8430a]"
                />
              </div>

              <div>
                <label
                  style={COND_STYLE}
                  className="block text-[11px] font-bold text-[#a09080] mb-1 uppercase tracking-[1.4px]"
                >
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={leaguePassword}
                  onChange={(e) => setLeaguePassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full bg-[#080605] border border-[#3a2818] rounded-[5px] px-3 py-2 text-xs text-[#f2ede8] focus:outline-none focus:border-[#e8430a]"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting || !leagueEmail || !leaguePassword}
                style={COND_STYLE}
                className="w-full py-2.5 px-4 bg-gradient-to-r from-[#e8430a] to-[#ff6b1a] hover:from-[#ff6b1a] hover:to-[#ff8c00] disabled:opacity-40 text-white rounded-[5px] font-extrabold text-[13px] uppercase tracking-[1.6px] transition-all cursor-pointer"
              >
                {isSubmitting ? 'Signing In...' : 'Sign In to Studio'}
              </button>
            </form>

            <button
              type="button"
              onClick={() => {
                clearAuthError();
                setIsAuthModalOpen(false);
              }}
              className="mt-4 text-xs text-[#a09080] hover:text-[#f2ede8] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
