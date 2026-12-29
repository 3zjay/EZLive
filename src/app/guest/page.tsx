'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  SwitchCamera,
  CheckCircle2,
  Radio,
  LogOut,
  RefreshCw,
  Wifi,
  WifiOff,
  AlertTriangle,
} from 'lucide-react';
import {
  GuestClientSession,
  GuestConnectionState,
  GuestRoomMeta,
  sanitizeGuestRoomId,
} from '@/services/guestRtc';

export default function GuestJoinPage() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const sessionRef = useRef<GuestClientSession | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const meterTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [roomId, setRoomId] = useState('hoopculture_court1');
  const [guestName, setGuestName] = useState('Sideline Reporter');
  const [guestRole, setGuestRole] = useState('Courtside Guest');
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedAudioId, setSelectedAudioId] = useState('');
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [hasMic, setHasMic] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [mediaReady, setMediaReady] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);

  const [joined, setJoined] = useState(false);
  const joinedRef = useRef(false);
  useEffect(() => {
    joinedRef.current = joined;
  }, [joined]);
  const isMutedRef = useRef(false);
  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);
  const isVideoOffRef = useRef(false);
  useEffect(() => {
    isVideoOffRef.current = isVideoOff;
  }, [isVideoOff]);

  const [connState, setConnState] = useState<GuestConnectionState>('idle');
  const [connError, setConnError] = useState<string | null>(null);
  const [hostMeta, setHostMeta] = useState<GuestRoomMeta>({
    hostOnline: false,
    hostUpdatedAt: 0,
    guestOnAir: false,
    guestMode: 'off',
  });

  // Read ?room= from URL without breaking static prerendering
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const rawRoom = params.get('room') || params.get('user');
    if (rawRoom) {
      setRoomId(sanitizeGuestRoomId(rawRoom));
    }
  }, []);

  // Unlock AudioContext on first user interaction (iOS Safari / Android Chrome)
  useEffect(() => {
    const unlock = () => {
      if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // RMS Time-Domain Mic VU Meter so guests can confirm their mic is live
  const setupMicMeter = useCallback((stream: MediaStream) => {
    if (meterTimerRef.current) {
      clearInterval(meterTimerRef.current);
      meterTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    const liveAudio = stream.getAudioTracks().some((t) => t.readyState === 'live');
    setHasMic(liveAudio);
    if (!liveAudio) {
      setMicLevel(0);
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      ctx.resume().catch(() => {});
      audioCtxRef.current = ctx;

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      const samples = new Uint8Array(analyser.fftSize);
      let lastLvl = -1;
      meterTimerRef.current = setInterval(() => {
        if (isMutedRef.current) {
          if (lastLvl !== 0) {
            lastLvl = 0;
            setMicLevel(0);
          }
          return;
        }
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
          return;
        }
        analyser.getByteTimeDomainData(samples);
        let sumSq = 0;
        for (let i = 0; i < samples.length; i++) {
          const norm = (samples[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / samples.length);
        const level = Math.min(100, Math.round(rms * 340));
        if (Math.abs(level - lastLvl) >= 3 || (level === 0 && lastLvl > 0)) {
          lastLvl = level;
          setMicLevel(level);
        }
      }, 120);
    } catch (err) {
      console.warn('[GuestGreenroom] Mic meter setup warning:', err);
    }
  }, []);

  // Watch studio room online/on-air meta live via Firebase RTDB
  useEffect(() => {
    const cleanRoom = sanitizeGuestRoomId(roomId);
    const client = new GuestClientSession(cleanRoom, {
      onStateChange: (state, err) => {
        setConnState(state);
        setConnError(err || null);
      },
      onHostMetaChange: (meta) => {
        setHostMeta(meta);
      },
    });
    client.watchRoom();
    sessionRef.current = client;

    return () => {
      client.destroy();
      if (sessionRef.current === client) {
        sessionRef.current = null;
      }
    };
  }, [roomId]);

  const refreshDevices = useCallback(async () => {
    try {
      const devs = await navigator.mediaDevices.enumerateDevices();
      setAudioDevices(devs.filter((d) => d.kind === 'audioinput'));
    } catch {}
  }, []);

  const acquireInitialMedia = useCallback(
    async (mode: 'user' | 'environment', audioDevId?: string) => {
      setMediaError(null);
      const audioConstraint: MediaTrackConstraints | boolean = audioDevId
        ? {
            deviceId: { ideal: audioDevId },
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          }
        : {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          };

      let stream: MediaStream | null = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: audioConstraint,
        });
      } catch {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: mode } },
            audio: audioDevId ? { deviceId: { ideal: audioDevId } } : true,
          });
        } catch {
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              video: true,
              audio: true,
            });
          } catch (err) {
            console.error('[GuestGreenroom] Camera/mic error:', err);
            setMediaReady(false);
            setHasMic(false);
            setMediaError('Allow camera and microphone access in your browser to join.');
            return;
          }
        }
      }

      if (!stream) return;

      stream.getAudioTracks().forEach((t) => {
        t.enabled = !isMutedRef.current;
      });
      stream.getVideoTracks().forEach((t) => {
        t.enabled = !isVideoOffRef.current;
      });

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }

      setupMicMeter(stream);
      setMediaReady(true);
      await refreshDevices();
    },
    [setupMicMeter, refreshDevices]
  );

  // Flip camera WITHOUT touching the active WebRTC microphone track when joined
  const switchCameraOnly = useCallback(async (mode: 'user' | 'environment') => {
    setMediaError(null);
    try {
      const videoStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: mode },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      const newVideoTrack = videoStream.getVideoTracks()[0];
      if (!newVideoTrack) return;
      newVideoTrack.enabled = !isVideoOffRef.current;

      if (sessionRef.current) {
        await sessionRef.current.replaceVideoTrack(newVideoTrack);
      }

      const existingAudioTracks = streamRef.current?.getAudioTracks() || [];
      streamRef.current?.getVideoTracks().forEach((t) => t.stop());

      const combined = new MediaStream([newVideoTrack, ...existingAudioTracks]);
      streamRef.current = combined;
      if (videoRef.current) {
        videoRef.current.srcObject = combined;
      }
      setMediaReady(true);
    } catch (err) {
      console.error('[GuestGreenroom] Flip camera error:', err);
      setMediaError('Could not switch camera lens.');
    }
  }, []);

  // Switch microphone input cleanly (works both before and during a live WebRTC call)
  const switchMicrophone = useCallback(
    async (audioDevId: string) => {
      setSelectedAudioId(audioDevId);
      if (!joinedRef.current) {
        await acquireInitialMedia(facingMode, audioDevId || undefined);
        return;
      }
      try {
        const audioOnlyStream = await navigator.mediaDevices.getUserMedia({
          video: false,
          audio: audioDevId
            ? { deviceId: { ideal: audioDevId }, echoCancellation: true, noiseSuppression: true }
            : { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        const newAudioTrack = audioOnlyStream.getAudioTracks()[0];
        if (!newAudioTrack) return;
        newAudioTrack.enabled = !isMutedRef.current;

        if (sessionRef.current) {
          await sessionRef.current.replaceAudioTrack(newAudioTrack);
        }

        const existingVideoTracks = streamRef.current?.getVideoTracks() || [];
        streamRef.current?.getAudioTracks().forEach((t) => t.stop());

        const combined = new MediaStream([...existingVideoTracks, newAudioTrack]);
        streamRef.current = combined;
        if (videoRef.current) {
          videoRef.current.srcObject = combined;
        }
        setupMicMeter(combined);
        await refreshDevices();
      } catch (err) {
        console.error('[GuestGreenroom] Switch mic error:', err);
        setMediaError('Could not switch microphone. Check browser mic permissions.');
      }
    },
    [facingMode, acquireInitialMedia, setupMicMeter, refreshDevices]
  );

  // Start initial camera + mic preview once on mount
  const initOnceRef = useRef(false);
  useEffect(() => {
    if (initOnceRef.current) return;
    initOnceRef.current = true;
    acquireInitialMedia('user');

    return () => {
      if (meterTimerRef.current) {
        clearInterval(meterTimerRef.current);
        meterTimerRef.current = null;
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [acquireInitialMedia]);

  const handleToggleMute = () => {
    audioCtxRef.current?.resume().catch(() => {});
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (nextMuted) setMicLevel(0);
    streamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });
  };

  const handleToggleVideo = () => {
    const nextOff = !isVideoOff;
    setIsVideoOff(nextOff);
    streamRef.current?.getVideoTracks().forEach((track) => {
      track.enabled = !nextOff;
    });
  };

  const handleFlipCamera = () => {
    const nextMode = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextMode);
    if (joinedRef.current) {
      switchCameraOnly(nextMode);
    } else {
      acquireInitialMedia(nextMode, selectedAudioId || undefined);
    }
  };

  const handleJoinGreenroom = async () => {
    audioCtxRef.current?.resume().catch(() => {});
    if (!streamRef.current) {
      await acquireInitialMedia(facingMode, selectedAudioId || undefined);
    }
    if (!streamRef.current || !sessionRef.current) return;
    setConnError(null);
    setJoined(true);
    try {
      await sessionRef.current.join(
        streamRef.current,
        guestName.trim() || 'Sideline Reporter',
        guestRole.trim() || 'Courtside Guest'
      );
    } catch (err) {
      console.error('[GuestGreenroom] Join error:', err);
      setConnState('error');
      setConnError(err instanceof Error ? err.message : 'Failed to connect to studio');
    }
  };

  const handleLeaveGreenroom = async () => {
    setJoined(false);
    setConnState('idle');
    setConnError(null);
    await sessionRef.current?.leave();
  };

  const statusPill = (() => {
    if (joined && hostMeta.guestOnAir && connState === 'connected') {
      const modeLabel =
        hostMeta.guestMode === 'split'
          ? 'SPLIT'
          : hostMeta.guestMode === 'pip'
            ? 'PIP'
            : 'FULL';
      return {
        label: `ON AIR • ${modeLabel}`,
        cls: 'bg-red-600 border-red-400 text-white shadow-[0_0_20px_rgba(220,38,38,0.65)]',
        dotCls: 'bg-white animate-pulse',
      };
    }
    if (joined && connState === 'connected') {
      return {
        label: 'Connected Backstage',
        cls: 'bg-[#080605]/85 border-emerald-500/60 text-emerald-400',
        dotCls: 'bg-emerald-400 animate-pulse',
      };
    }
    if (joined && connState === 'connecting') {
      return {
        label: 'Connecting to Studio...',
        cls: 'bg-[#080605]/85 border-[#fbbf24]/60 text-[#fbbf24]',
        dotCls: 'bg-[#fbbf24] animate-pulse',
      };
    }
    if (joined && (connState === 'disconnected' || connState === 'error')) {
      return {
        label: 'Connection Lost',
        cls: 'bg-[#080605]/85 border-rose-500/60 text-rose-400',
        dotCls: 'bg-rose-400',
      };
    }
    return {
      label: 'Preview Ready',
      cls: 'bg-[#080605]/85 border-[#3a2818] text-[#fbbf24]',
      dotCls: 'bg-[#fbbf24]',
    };
  })();

  const meterSegments = 14;
  const activeSegments = isMuted || !hasMic ? 0 : Math.round((micLevel / 100) * meterSegments);

  return (
    <div className="min-h-[100dvh] bg-[#080605] text-[#f2ede8] flex flex-col items-center justify-center p-4 font-sans select-none">
      <div className="w-full max-w-lg bg-[#140f0b] border border-[#3a2818] border-t-[3px] border-t-[#e8430a] rounded-3xl p-5 sm:p-6 shadow-2xl flex flex-col items-center text-center space-y-4">
        {/* Header */}
        <div className="w-full flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/hc-live-app-icon.png"
              alt="Hoop Culture"
              className="h-9 w-9 object-contain rounded-lg shrink-0"
            />
            <div className="text-left min-w-0">
              <div className="font-condensed font-black text-base tracking-wider uppercase leading-none text-white truncate">
                Hoop Culture Greenroom
              </div>
              <div className="text-[10px] font-mono text-[#fbbf24]/85 mt-0.5 truncate">
                Room: {sanitizeGuestRoomId(roomId)}
              </div>
            </div>
          </div>

          <div
            className={`px-2.5 py-1 rounded-full border text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 shrink-0 ${
              hostMeta.hostOnline
                ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                : 'bg-[#1d1410] border-[#3a2818] text-[#d6cbbd]/70'
            }`}
          >
            {hostMeta.hostOnline ? <Wifi size={11} /> : <WifiOff size={11} />}
            <span>{hostMeta.hostOnline ? 'Studio Live' : 'Host Offline'}</span>
          </div>
        </div>

        {/* Camera Preview */}
        <div className="relative w-full aspect-video bg-black rounded-2xl overflow-hidden border border-[#3a2818] shadow-inner flex items-center justify-center">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`w-full h-full object-cover ${facingMode === 'user' ? 'scale-x-[-1]' : ''} ${
              isVideoOff ? 'hidden' : ''
            }`}
          />
          {isVideoOff && (
            <div className="flex flex-col items-center gap-1.5 text-slate-400">
              <VideoOff size={28} />
              <span className="font-bold text-xs uppercase tracking-wider">Camera Muted</span>
            </div>
          )}

          {mediaError && (
            <div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center p-4 gap-2 text-center">
              <AlertTriangle size={24} className="text-[#fbbf24]" />
              <p className="text-xs text-[#f2ede8] font-semibold">{mediaError}</p>
              <button
                type="button"
                onClick={() => acquireInitialMedia(facingMode, selectedAudioId || undefined)}
                className="px-4 py-1.5 rounded-lg bg-[#e8430a] text-white text-xs font-bold cursor-pointer"
              >
                Retry Camera &amp; Mic
              </button>
            </div>
          )}

          {/* Status Badge */}
          <div
            className={`absolute top-3 left-3 backdrop-blur-md px-3 py-1 rounded-full border flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider ${statusPill.cls}`}
          >
            <span className={`w-2 h-2 rounded-full ${statusPill.dotCls}`} />
            <span>{statusPill.label}</span>
          </div>

          {(!hasMic || isMuted) && !isVideoOff && (
            <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-rose-600/90 text-white text-[10px] font-bold flex items-center gap-1">
              <MicOff size={11} />
              <span>{!hasMic ? 'No Mic' : 'Mic Muted'}</span>
            </div>
          )}
        </div>

        {/* Live RMS Mic Level Meter */}
        <div className="w-full px-3 py-2 rounded-xl bg-[#0b0806] border border-[#2c2018] flex items-center gap-2.5">
          <span
            className={`text-[10px] font-mono font-black uppercase tracking-wider shrink-0 ${
              !hasMic
                ? 'text-rose-400'
                : isMuted
                  ? 'text-[#d6cbbd]/50'
                  : micLevel > 5
                    ? 'text-emerald-400'
                    : 'text-[#fbbf24]/80'
            }`}
          >
            {!hasMic ? 'NO MIC' : isMuted ? 'MUTED' : 'MIC LIVE'}
          </span>
          <div
            className="flex-1 grid gap-1"
            style={{ gridTemplateColumns: `repeat(${meterSegments}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: meterSegments }).map((_, idx) => {
              const lit = idx < activeSegments;
              const cls = !lit
                ? 'bg-[#231912]'
                : idx >= 11
                  ? 'bg-rose-500'
                  : idx >= 8
                    ? 'bg-[#e8430a]'
                    : idx >= 5
                      ? 'bg-[#fbbf24]'
                      : 'bg-emerald-400';
              return <div key={idx} className={`h-2.5 rounded-[2px] transition-colors duration-75 ${cls}`} />;
            })}
          </div>
          {!hasMic ? (
            <button
              type="button"
              onClick={() => switchMicrophone(selectedAudioId)}
              className="text-[10px] font-bold text-[#fbbf24] hover:underline shrink-0 cursor-pointer"
            >
              Retry
            </button>
          ) : (
            <span className="text-[10px] font-mono text-[#d6cbbd]/60 w-7 text-right shrink-0">
              {isMuted ? 0 : micLevel}%
            </span>
          )}
        </div>

        {/* Media Controls */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleToggleMute}
            className={`h-11 px-4 rounded-full font-bold text-xs flex items-center gap-2 transition cursor-pointer ${
              isMuted
                ? 'bg-rose-600 text-white shadow-lg shadow-rose-950/50'
                : 'bg-[#1d1410] text-slate-100 hover:bg-[#2a1e14] border border-[#3a2818]'
            }`}
          >
            {isMuted ? <MicOff size={16} /> : <Mic size={16} />}
            <span>{isMuted ? 'Unmute' : 'Mic On'}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleVideo}
            className={`h-11 px-4 rounded-full font-bold text-xs flex items-center gap-2 transition cursor-pointer ${
              isVideoOff
                ? 'bg-rose-600 text-white shadow-lg shadow-rose-950/50'
                : 'bg-[#1d1410] text-slate-100 hover:bg-[#2a1e14] border border-[#3a2818]'
            }`}
          >
            {isVideoOff ? <VideoOff size={16} /> : <Video size={16} />}
            <span>{isVideoOff ? 'Cam Off' : 'Cam On'}</span>
          </button>

          <button
            type="button"
            onClick={handleFlipCamera}
            className="h-11 w-11 rounded-full bg-[#1d1410] text-slate-100 hover:bg-[#2a1e14] border border-[#3a2818] flex items-center justify-center transition cursor-pointer"
            title="Switch front / rear camera"
          >
            <SwitchCamera size={17} />
          </button>
        </div>

        {/* Optional Mic Picker when multiple microphones exist (e.g. Bluetooth / Lav Mic) */}
        {audioDevices.length > 1 && (
          <div className="w-full text-left">
            <label className="block text-[10px] font-bold text-[#d6cbbd]/65 uppercase mb-1">
              Microphone Input
            </label>
            <select
              value={selectedAudioId}
              onChange={(e) => switchMicrophone(e.target.value)}
              className="w-full bg-[#080605] border border-[#3a2818] rounded-xl px-3 py-2 text-[#f2ede8] text-xs font-semibold focus:outline-none focus:border-[#e8430a]"
            >
              <option value="">Default Microphone</option>
              {audioDevices.map((dev, i) => (
                <option key={dev.deviceId || i} value={dev.deviceId}>
                  {dev.label || `Microphone ${i + 1}`}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Join Form vs Connected Backstage Card */}
        {!joined ? (
          <div className="w-full space-y-2.5 pt-1 text-left">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold text-[#d6cbbd]/75 uppercase mb-1">
                  Your Name
                </label>
                <input
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="e.g. Coach Mike"
                  className="w-full bg-[#080605] border border-[#3a2818] rounded-xl px-3.5 py-2.5 text-white font-bold text-xs focus:outline-none focus:border-[#e8430a]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-[#d6cbbd]/75 uppercase mb-1">
                  Role / Title
                </label>
                <input
                  type="text"
                  value={guestRole}
                  onChange={(e) => setGuestRole(e.target.value)}
                  placeholder="e.g. Courtside Guest"
                  className="w-full bg-[#080605] border border-[#3a2818] rounded-xl px-3.5 py-2.5 text-white font-bold text-xs focus:outline-none focus:border-[#e8430a]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-[#d6cbbd]/75 uppercase mb-1">
                Studio Room Code
              </label>
              <input
                type="text"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                placeholder="hoopculture_court1"
                className="w-full bg-[#080605] border border-[#3a2818] rounded-xl px-3.5 py-2 text-[#fbbf24] font-mono text-xs focus:outline-none focus:border-[#e8430a]"
              />
            </div>

            <button
              type="button"
              disabled={!mediaReady && !mediaError}
              onClick={handleJoinGreenroom}
              className="w-full py-3 mt-1 bg-gradient-to-r from-[#e8430a] to-[#ff6b1a] hover:brightness-110 disabled:opacity-50 rounded-xl font-condensed font-black text-base uppercase tracking-widest text-white transition shadow-lg shadow-orange-950/40 cursor-pointer"
            >
              Enter Backstage Greenroom
            </button>
          </div>
        ) : (
          <div className="w-full space-y-2.5">
            <div
              className={`p-3.5 rounded-2xl border w-full flex items-center justify-between gap-3 text-left ${
                hostMeta.guestOnAir && connState === 'connected'
                  ? 'bg-red-950/35 border-red-500/60'
                  : 'bg-[#080605] border-[#3a2818]'
              }`}
            >
              <div className="min-w-0">
                <div
                  className={`font-bold text-xs flex items-center gap-1.5 ${
                    hostMeta.guestOnAir && connState === 'connected'
                      ? 'text-red-400'
                      : connState === 'connected'
                        ? 'text-emerald-400'
                        : connState === 'connecting'
                          ? 'text-[#fbbf24]'
                          : 'text-rose-400'
                  }`}
                >
                  {hostMeta.guestOnAir && connState === 'connected' ? (
                    <>
                      <Radio size={14} className="animate-pulse" /> YOU ARE LIVE ON AIR
                    </>
                  ) : connState === 'connected' ? (
                    <>
                      <CheckCircle2 size={14} /> Connected Backstage
                    </>
                  ) : connState === 'connecting' ? (
                    <>
                      <RefreshCw size={14} className="animate-spin" /> Connecting WebRTC...
                    </>
                  ) : (
                    <>
                      <AlertTriangle size={14} /> {connError || 'Disconnected from Studio'}
                    </>
                  )}
                </div>
                <div className="text-[11px] text-[#d6cbbd]/70 mt-0.5 truncate">
                  {hostMeta.guestOnAir && connState === 'connected'
                    ? `${guestName} • ${hostMeta.guestMode.toUpperCase()} view on broadcast`
                    : connState === 'connected'
                      ? `Waiting for studio host to bring ${guestName} live.`
                      : hostMeta.hostOnline
                        ? 'Negotiating direct camera link with studio host...'
                        : 'Open EZLive Studio on the host device to finish connecting.'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleJoinGreenroom}
                className="h-10 rounded-xl bg-[#1d1410] hover:bg-[#2a1e14] border border-[#3a2818] text-[#fbbf24] font-condensed font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw size={13} />
                <span>Reconnect</span>
              </button>
              <button
                type="button"
                onClick={handleLeaveGreenroom}
                className="h-10 rounded-xl bg-rose-950/50 hover:bg-rose-900/60 border border-rose-500/40 text-rose-300 font-condensed font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogOut size={13} />
                <span>Leave</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
