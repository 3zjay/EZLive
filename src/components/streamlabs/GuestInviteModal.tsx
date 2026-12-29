'use client';

import React, { useState } from 'react';
import { X, Copy, Check, Shield, Users, Share2, Radio, UserMinus } from 'lucide-react';
import {
  GuestConnectionState,
  GuestDisplayMode,
  GuestParticipantInfo,
} from '@/services/guestRtc';

interface GuestInviteModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomId: string;
  guestState: GuestConnectionState;
  guestInfo: GuestParticipantInfo | null;
  guestDisplayMode: GuestDisplayMode;
  onChangeGuestMode: (mode: GuestDisplayMode) => void;
  onKickGuest?: () => void;
}

export const GuestInviteModal: React.FC<GuestInviteModalProps> = ({
  isOpen,
  onClose,
  roomId,
  guestState,
  guestInfo,
  guestDisplayMode,
  onChangeGuestMode,
  onKickGuest,
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const currentHost =
    typeof window !== 'undefined' ? window.location.origin : 'https://live.hoopculture.ca';
  const guestLink = `${currentHost}/guest?room=${encodeURIComponent(roomId)}`;

  const handleCopy = () => {
    navigator.clipboard.writeText(guestLink).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      navigator
        .share({
          title: 'Join Hoop Culture Live Broadcast',
          text: 'Tap this link to join our live broadcast as a guest:',
          url: guestLink,
        })
        .catch(() => {});
    } else {
      handleCopy();
    }
  };

  const isConnected = guestState === 'connected';
  const isConnecting = guestState === 'connecting';

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-50 select-none text-xs">
      <div className="bg-[#140f0b] border border-[#3a2818] border-t-[3px] border-t-[#e8430a] rounded-2xl w-full max-w-md shadow-2xl overflow-hidden text-[#f2ede8]">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#2c2018] flex items-center justify-between bg-[#0d0907]">
          <div className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/hc-live-app-icon.png"
              alt="Hoop Culture"
              className="w-6 h-6 rounded object-contain"
            />
            <h3 className="font-condensed font-black text-base text-white tracking-wider uppercase">
              Hoop Culture Guest Greenroom
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 hover:bg-[#221811] rounded-lg text-[#d6cbbd]/70 hover:text-white cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4">
          <p className="text-xs text-[#d6cbbd]/80 leading-relaxed">
            Send this link to a second phone, tablet, or laptop for{' '}
            <b className="text-white">Intermission</b> or <b className="text-white">Interview</b>.
            No app install needed — direct WebRTC camera &amp; mic feed.
          </p>

          <div>
            <label className="block text-[10px] font-bold text-[#fbbf24] uppercase tracking-wider mb-1">
              Guest Direct Link (Room: {roomId})
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                readOnly
                value={guestLink}
                className="flex-1 bg-[#080605] border border-[#3a2818] rounded-xl px-3 py-2 text-[#f2ede8] font-mono text-[11px] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="px-3 py-2 bg-[#e8430a] hover:bg-[#ff5a1f] text-white font-bold rounded-xl flex items-center gap-1 transition shadow cursor-pointer shrink-0"
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
              <button
                type="button"
                onClick={handleShare}
                className="mt-2 w-full h-9 rounded-xl bg-[#1d1410] hover:bg-[#2a1e14] border border-[#3a2818] text-[#fbbf24] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Share2 size={13} />
                <span>Share Invite Link</span>
              </button>
            )}
          </div>

          {/* Live Backstage Status */}
          {isConnected || isConnecting ? (
            <div className="bg-[#080605] p-3.5 rounded-xl border border-emerald-500/40 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-xs flex items-center gap-1.5 text-emerald-400">
                    {guestDisplayMode !== 'off' ? (
                      <>
                        <Radio size={13} className="text-red-400 animate-pulse" />
                        <span className="text-red-400">ON AIR • {guestDisplayMode.toUpperCase()}</span>
                      </>
                    ) : isConnecting ? (
                      <span className="text-[#fbbf24]">Connecting WebRTC...</span>
                    ) : (
                      <span>● Backstage Ready</span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#f2ede8] font-semibold truncate mt-0.5">
                    {guestInfo?.name || 'Remote Guest'}{' '}
                    <span className="text-[#d6cbbd]/60 font-normal">
                      ({guestInfo?.role || 'Courtside Guest'})
                    </span>
                  </div>
                </div>
                {onKickGuest && (
                  <button
                    type="button"
                    onClick={onKickGuest}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-950/60 border border-rose-500/40 text-rose-300 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <UserMinus size={12} />
                    <span>Drop</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { id: 'off', label: 'Off' },
                    { id: 'full', label: 'Full' },
                    { id: 'split', label: 'Split' },
                    { id: 'pip', label: 'PiP' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChangeGuestMode(m.id)}
                    className={`h-8 rounded-lg border font-condensed font-black text-[11px] uppercase tracking-wider cursor-pointer transition ${
                      guestDisplayMode === m.id
                        ? 'bg-[#e8430a] border-[#fbbf24]/60 text-white'
                        : 'bg-[#140f0b] border-[#2d2119] text-[#d6cbbd]/80 hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="bg-[#080605] p-3.5 rounded-xl border border-[#2c2018] flex items-start gap-2.5 text-[#d6cbbd]/75 text-[11px]">
              <Shield size={16} className="text-[#fbbf24] shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-white mb-0.5 flex items-center gap-1.5">
                  <Users size={12} className="text-emerald-400" />
                  Backstage Screening Room
                </div>
                <div>
                  Guests enter backstage first. You control when they appear on air (Full, Split,
                  or PiP) and when their mic is live on stream.
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#2c2018] bg-[#0d0907] flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-[#221811] hover:bg-[#2d2119] border border-[#3a2818] rounded-xl font-bold text-[#f2ede8] cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
