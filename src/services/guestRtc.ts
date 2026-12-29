import {
  ref,
  set,
  update,
  remove,
  onValue,
  onChildAdded,
  push,
  onDisconnect,
  off,
  DataSnapshot,
} from 'firebase/database';
import { rtdb } from '@/services/firebase';

export type GuestDisplayMode = 'off' | 'full' | 'split' | 'pip';

export type GuestConnectionState =
  | 'idle'
  | 'waiting'
  | 'connecting'
  | 'connected'
  | 'disconnected'
  | 'error';

export interface GuestParticipantInfo {
  sessionId: string;
  name: string;
  role: string;
  joinedAt: number;
}

export interface GuestRoomMeta {
  hostOnline: boolean;
  hostUpdatedAt: number;
  guestOnAir: boolean;
  guestMode: GuestDisplayMode;
}

interface GuestOfferPayload {
  sessionId: string;
  name: string;
  role: string;
  offer: { type: RTCSdpType; sdp?: string };
  joinedAt: number;
}

interface HostAnswerPayload {
  answerForSessionId: string;
  answer: { type: RTCSdpType; sdp?: string };
  answeredAt: number;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ],
  iceCandidatePoolSize: 6,
};

const STALE_GUEST_AGE_MS = 60 * 60 * 1000; // 1 hour

export function sanitizeGuestRoomId(input?: string | null): string {
  const cleaned = (input || '')
    .toLowerCase()
    .trim()
    .replace(/[@.#$[\]/]/g, '_')
    .replace(/[^a-z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return cleaned || 'hoopculture_court1';
}

function serializeIceCandidate(candidate: RTCIceCandidate): Record<string, unknown> {
  const json = candidate.toJSON();
  return {
    candidate: json.candidate || '',
    sdpMid: json.sdpMid ?? null,
    sdpMLineIndex: json.sdpMLineIndex ?? null,
    usernameFragment: json.usernameFragment ?? null,
  };
}

/**
 * Host-side WebRTC receiver & signaling controller running inside /studio.
 * Listens on Firebase RTDB under ezlive_guest_rooms/<roomId>.
 */
export class GuestHostSession {
  public readonly roomId: string;
  private onStateChange: (
    state: GuestConnectionState,
    info: GuestParticipantInfo | null,
    errorMsg?: string
  ) => void;
  private onRemoteStream: (
    stream: MediaStream | null,
    info: GuestParticipantInfo | null
  ) => void;
  private getHostStream?: () => MediaStream | null;

  private pc: RTCPeerConnection | null = null;
  private remoteStream: MediaStream | null = null;
  private activeSessionId: string | null = null;
  private activeGuestInfo: GuestParticipantInfo | null = null;
  private unsubGuest: (() => void) | null = null;
  private unsubGuestCandidates: (() => void) | null = null;
  private destroyed = false;
  private currentMode: GuestDisplayMode = 'off';

  constructor(
    roomId: string,
    callbacks: {
      onStateChange: (
        state: GuestConnectionState,
        info: GuestParticipantInfo | null,
        errorMsg?: string
      ) => void;
      onRemoteStream: (
        stream: MediaStream | null,
        info: GuestParticipantInfo | null
      ) => void;
      getHostStream?: () => MediaStream | null;
    }
  ) {
    this.roomId = sanitizeGuestRoomId(roomId);
    this.onStateChange = callbacks.onStateChange;
    this.onRemoteStream = callbacks.onRemoteStream;
    this.getHostStream = callbacks.getHostStream;
  }

  private get basePath(): string {
    return `ezlive_guest_rooms/${this.roomId}`;
  }

  public start(): void {
    if (this.destroyed) return;
    const metaRef = ref(rtdb, `${this.basePath}/meta`);
    const guestRef = ref(rtdb, `${this.basePath}/guest`);

    update(metaRef, {
      hostOnline: true,
      hostUpdatedAt: Date.now(),
      guestOnAir: false,
      guestMode: 'off',
    }).catch((err) => {
      console.warn('[GuestHostSession] Failed to publish host online meta:', err);
    });

    try {
      onDisconnect(metaRef).update({
        hostOnline: false,
        guestOnAir: false,
        guestMode: 'off',
        hostUpdatedAt: Date.now(),
      });
    } catch {}

    this.onStateChange('waiting', null);

    const handleGuest = (snapshot: DataSnapshot) => {
      if (this.destroyed) return;
      const val = snapshot.val() as GuestOfferPayload | null;

      if (!val || !val.sessionId || !val.offer?.sdp) {
        if (this.activeSessionId) {
          this.teardownPeer();
          this.onRemoteStream(null, null);
          this.onStateChange('waiting', null);
          this.setOnAirStatus('off');
        }
        return;
      }

      // Ignore stale guest offers left over from previous sessions
      const age = Date.now() - (val.joinedAt || 0);
      if (val.joinedAt && age > STALE_GUEST_AGE_MS) {
        return;
      }

      if (val.sessionId === this.activeSessionId) {
        // Metadata refresh only (e.g. name/role updated)
        this.activeGuestInfo = {
          sessionId: val.sessionId,
          name: val.name || 'Courtside Guest',
          role: val.role || 'Remote Guest',
          joinedAt: val.joinedAt || Date.now(),
        };
        return;
      }

      this.handleIncomingOffer(val).catch((err) => {
        console.error('[GuestHostSession] Failed to handle guest offer:', err);
        this.onStateChange(
          'error',
          this.activeGuestInfo,
          err instanceof Error ? err.message : 'Failed to connect guest'
        );
      });
    };

    onValue(guestRef, handleGuest, (err) => {
      console.error('[GuestHostSession] RTDB listener error:', err);
      this.onStateChange('error', null, 'Signaling connection error');
    });
    this.unsubGuest = () => off(guestRef, 'value', handleGuest);
  }

  private async handleIncomingOffer(payload: GuestOfferPayload): Promise<void> {
    this.teardownPeer();
    if (this.destroyed) return;

    const info: GuestParticipantInfo = {
      sessionId: payload.sessionId,
      name: (payload.name || 'Courtside Guest').trim().slice(0, 48),
      role: (payload.role || 'Remote Guest').trim().slice(0, 48),
      joinedAt: payload.joinedAt || Date.now(),
    };
    this.activeSessionId = info.sessionId;
    this.activeGuestInfo = info;
    this.onStateChange('connecting', info);

    const pc = new RTCPeerConnection(RTC_CONFIG);
    this.pc = pc;
    const inboundStream = new MediaStream();
    this.remoteStream = inboundStream;

    // Send Host camera + mic back to Guest for a true two-way live call
    const hostStream = this.getHostStream?.() || null;
    if (hostStream) {
      hostStream.getTracks().forEach((track) => {
        if (track.readyState === 'live') {
          try {
            pc.addTrack(track, hostStream);
          } catch {}
        }
      });
    }

    const pendingCandidates: RTCIceCandidateInit[] = [];
    let remoteDescSet = false;

    pc.ontrack = (event) => {
      if (this.destroyed || this.pc !== pc) return;
      if (event.streams && event.streams[0]) {
        event.streams[0].getTracks().forEach((track) => {
          if (!inboundStream.getTracks().some((t) => t.id === track.id)) {
            inboundStream.addTrack(track);
          }
        });
      } else if (event.track) {
        if (!inboundStream.getTracks().some((t) => t.id === event.track.id)) {
          inboundStream.addTrack(event.track);
        }
      }
      // Emit a fresh MediaStream wrapper so React updates when audio arrives after video
      this.onRemoteStream(new MediaStream(inboundStream.getTracks()), info);
    };

    const hostCandidatesRef = ref(rtdb, `${this.basePath}/hostCandidates/${info.sessionId}`);
    pc.onicecandidate = (event) => {
      if (!event.candidate || this.destroyed || this.pc !== pc) return;
      push(hostCandidatesRef, serializeIceCandidate(event.candidate)).catch(() => {});
    };

    const updateConnState = () => {
      if (this.destroyed || this.pc !== pc) return;
      const cs = pc.connectionState;
      const ics = pc.iceConnectionState;
      if (cs === 'connected' || ics === 'connected' || ics === 'completed') {
        this.onStateChange('connected', info);
      } else if (cs === 'failed' || cs === 'closed' || ics === 'failed' || ics === 'closed') {
        this.onRemoteStream(null, null);
        this.onStateChange('disconnected', info);
        this.setOnAirStatus('off');
      } else if (cs === 'connecting' || ics === 'checking') {
        this.onStateChange('connecting', info);
      }
    };

    pc.onconnectionstatechange = updateConnState;
    pc.oniceconnectionstatechange = updateConnState;

    // Clear any stale host candidates for this sessionId and apply remote offer
    await remove(hostCandidatesRef).catch(() => {});
    await pc.setRemoteDescription(new RTCSessionDescription(payload.offer));
    remoteDescSet = true;

    for (const c of pendingCandidates) {
      await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
    }
    pendingCandidates.length = 0;

    if (this.destroyed || this.pc !== pc) return;

    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);

    const answerPayload: HostAnswerPayload = {
      answerForSessionId: info.sessionId,
      answer: {
        type: answer.type,
        sdp: answer.sdp,
      },
      answeredAt: Date.now(),
    };
    await set(ref(rtdb, `${this.basePath}/hostAnswer`), answerPayload);

    // Subscribe to guest ICE candidates
    const guestCandidatesRef = ref(rtdb, `${this.basePath}/guestCandidates/${info.sessionId}`);
    const handleCandidate = (snap: DataSnapshot) => {
      if (this.destroyed || this.pc !== pc) return;
      const data = snap.val() as RTCIceCandidateInit | null;
      if (!data || !data.candidate) return;
      if (remoteDescSet) {
        pc.addIceCandidate(new RTCIceCandidate(data)).catch(() => {});
      } else {
        pendingCandidates.push(data);
      }
    };
    onChildAdded(guestCandidatesRef, handleCandidate);
    this.unsubGuestCandidates = () => off(guestCandidatesRef, 'child_added', handleCandidate);
  }

  public setOnAirStatus(mode: GuestDisplayMode): void {
    this.currentMode = mode;
    if (this.destroyed) return;
    update(ref(rtdb, `${this.basePath}/meta`), {
      guestOnAir: mode !== 'off',
      guestMode: mode,
      hostUpdatedAt: Date.now(),
    }).catch(() => {});
  }

  public async replaceHostStream(stream: MediaStream | null): Promise<void> {
    if (!this.pc || !stream) return;
    const senders = this.pc.getSenders();
    const newVideo = stream.getVideoTracks().find((t) => t.readyState === 'live');
    const newAudio = stream.getAudioTracks().find((t) => t.readyState === 'live');
    const videoSender = senders.find((s) => s.track?.kind === 'video');
    const audioSender = senders.find((s) => s.track?.kind === 'audio');
    try {
      if (newVideo && videoSender) {
        await videoSender.replaceTrack(newVideo);
      }
      if (newAudio && audioSender) {
        await audioSender.replaceTrack(newAudio);
      }
    } catch (err) {
      console.warn('[GuestHostSession] replaceHostStream warning:', err);
    }
  }

  public async kickGuest(): Promise<void> {
    const oldSessionId = this.activeSessionId;
    this.teardownPeer();
    this.onRemoteStream(null, null);
    this.onStateChange('waiting', null);
    this.setOnAirStatus('off');
    await Promise.all([
      remove(ref(rtdb, `${this.basePath}/guest`)).catch(() => {}),
      remove(ref(rtdb, `${this.basePath}/hostAnswer`)).catch(() => {}),
      oldSessionId
        ? remove(ref(rtdb, `${this.basePath}/guestCandidates/${oldSessionId}`)).catch(() => {})
        : Promise.resolve(),
      oldSessionId
        ? remove(ref(rtdb, `${this.basePath}/hostCandidates/${oldSessionId}`)).catch(() => {})
        : Promise.resolve(),
    ]);
  }

  private teardownPeer(): void {
    if (this.unsubGuestCandidates) {
      this.unsubGuestCandidates();
      this.unsubGuestCandidates = null;
    }
    if (this.pc) {
      try {
        this.pc.ontrack = null;
        this.pc.onicecandidate = null;
        this.pc.onconnectionstatechange = null;
        this.pc.oniceconnectionstatechange = null;
        this.pc.close();
      } catch {}
      this.pc = null;
    }
    this.remoteStream = null;
    this.activeSessionId = null;
    this.activeGuestInfo = null;
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.unsubGuest) {
      this.unsubGuest();
      this.unsubGuest = null;
    }
    this.teardownPeer();
    update(ref(rtdb, `${this.basePath}/meta`), {
      hostOnline: false,
      guestOnAir: false,
      guestMode: this.currentMode === 'off' ? 'off' : 'off',
      hostUpdatedAt: Date.now(),
    }).catch(() => {});
  }
}

/**
 * Guest-side WebRTC sender & signaling controller running inside /guest.
 */
export class GuestClientSession {
  public readonly roomId: string;
  private onStateChange: (state: GuestConnectionState, errorMsg?: string) => void;
  private onHostMetaChange: (meta: GuestRoomMeta) => void;
  private onHostStream?: (stream: MediaStream | null) => void;

  private pc: RTCPeerConnection | null = null;
  private sessionId: string | null = null;
  private unsubMeta: (() => void) | null = null;
  private unsubAnswer: (() => void) | null = null;
  private unsubHostCandidates: (() => void) | null = null;
  private destroyed = false;

  constructor(
    roomId: string,
    callbacks: {
      onStateChange: (state: GuestConnectionState, errorMsg?: string) => void;
      onHostMetaChange: (meta: GuestRoomMeta) => void;
      onHostStream?: (stream: MediaStream | null) => void;
    }
  ) {
    this.roomId = sanitizeGuestRoomId(roomId);
    this.onStateChange = callbacks.onStateChange;
    this.onHostMetaChange = callbacks.onHostMetaChange;
    this.onHostStream = callbacks.onHostStream;
  }

  private get basePath(): string {
    return `ezlive_guest_rooms/${this.roomId}`;
  }

  public watchRoom(): void {
    if (this.unsubMeta || this.destroyed) return;
    const metaRef = ref(rtdb, `${this.basePath}/meta`);
    const handleMeta = (snap: DataSnapshot) => {
      if (this.destroyed) return;
      const val = snap.val() as Partial<GuestRoomMeta> | null;
      this.onHostMetaChange({
        hostOnline: Boolean(val?.hostOnline),
        hostUpdatedAt: val?.hostUpdatedAt || 0,
        guestOnAir: Boolean(val?.guestOnAir),
        guestMode: (val?.guestMode as GuestDisplayMode) || 'off',
      });
    };
    onValue(metaRef, handleMeta);
    this.unsubMeta = () => off(metaRef, 'value', handleMeta);
  }

  public async join(stream: MediaStream, name: string, role: string): Promise<void> {
    await this.leave();
    if (this.destroyed) return;

    this.watchRoom();
    const sessionId = `guest_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    this.sessionId = sessionId;
    this.onStateChange('connecting');

    const pc = new RTCPeerConnection(RTC_CONFIG);
    this.pc = pc;
    const inboundHostStream = new MediaStream();

    pc.ontrack = (event) => {
      if (this.destroyed || this.pc !== pc) return;
      if (event.streams && event.streams[0]) {
        event.streams[0].getTracks().forEach((track) => {
          if (!inboundHostStream.getTracks().some((t) => t.id === track.id)) {
            inboundHostStream.addTrack(track);
          }
        });
      } else if (event.track) {
        if (!inboundHostStream.getTracks().some((t) => t.id === event.track.id)) {
          inboundHostStream.addTrack(event.track);
        }
      }
      this.onHostStream?.(new MediaStream(inboundHostStream.getTracks()));
    };

    stream.getTracks().forEach((track) => {
      pc.addTrack(track, stream);
    });

    const guestCandidatesRef = ref(rtdb, `${this.basePath}/guestCandidates/${sessionId}`);
    const guestRef = ref(rtdb, `${this.basePath}/guest`);
    const answerRef = ref(rtdb, `${this.basePath}/hostAnswer`);
    const hostCandidatesRef = ref(rtdb, `${this.basePath}/hostCandidates/${sessionId}`);

    pc.onicecandidate = (event) => {
      if (!event.candidate || this.destroyed || this.pc !== pc) return;
      push(guestCandidatesRef, serializeIceCandidate(event.candidate)).catch(() => {});
    };

    const updateConnState = () => {
      if (this.destroyed || this.pc !== pc) return;
      const cs = pc.connectionState;
      const ics = pc.iceConnectionState;
      if (cs === 'connected' || ics === 'connected' || ics === 'completed') {
        this.onStateChange('connected');
      } else if (cs === 'failed' || cs === 'closed' || ics === 'failed' || ics === 'closed') {
        this.onHostStream?.(null);
        this.onStateChange('disconnected', 'Connection dropped. Tap Reconnect.');
      } else if (cs === 'connecting' || ics === 'checking') {
        this.onStateChange('connecting');
      }
    };
    pc.onconnectionstatechange = updateConnState;
    pc.oniceconnectionstatechange = updateConnState;

    try {
      onDisconnect(guestRef).remove();
    } catch {}

    const offer = await pc.createOffer({
      offerToReceiveAudio: true,
      offerToReceiveVideo: true,
    });
    await pc.setLocalDescription(offer);

    if (this.destroyed || this.pc !== pc) return;

    await remove(answerRef).catch(() => {});
    await set(guestRef, {
      sessionId,
      name: (name || 'Courtside Guest').trim().slice(0, 48),
      role: (role || 'Courtside Guest').trim().slice(0, 48),
      offer: {
        type: offer.type,
        sdp: offer.sdp,
      },
      joinedAt: Date.now(),
    });

    let answerApplied = false;
    const pendingCandidates: RTCIceCandidateInit[] = [];

    const handleHostCandidate = (snap: DataSnapshot) => {
      if (this.destroyed || this.pc !== pc) return;
      const data = snap.val() as RTCIceCandidateInit | null;
      if (!data || !data.candidate) return;
      if (answerApplied) {
        pc.addIceCandidate(new RTCIceCandidate(data)).catch(() => {});
      } else {
        pendingCandidates.push(data);
      }
    };

    const handleAnswer = async (snap: DataSnapshot) => {
      if (this.destroyed || this.pc !== pc || answerApplied) return;
      const val = snap.val() as HostAnswerPayload | null;
      if (!val || val.answerForSessionId !== sessionId || !val.answer?.sdp) return;
      if (pc.signalingState !== 'have-local-offer') return;

      try {
        await pc.setRemoteDescription(new RTCSessionDescription(val.answer));
        answerApplied = true;
        for (const c of pendingCandidates) {
          await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
        }
        pendingCandidates.length = 0;
      } catch (err) {
        console.error('[GuestClientSession] Failed to apply host answer:', err);
        this.onStateChange('error', 'Could not finalize connection with studio');
      }
    };

    onChildAdded(hostCandidatesRef, handleHostCandidate);
    this.unsubHostCandidates = () => off(hostCandidatesRef, 'child_added', handleHostCandidate);

    onValue(answerRef, handleAnswer);
    this.unsubAnswer = () => off(answerRef, 'value', handleAnswer);
  }

  public async replaceVideoTrack(newTrack: MediaStreamTrack): Promise<void> {
    if (!this.pc) return;
    const videoSender = this.pc.getSenders().find((s) => s.track?.kind === 'video');
    if (videoSender) {
      await videoSender.replaceTrack(newTrack);
    }
  }

  public async replaceAudioTrack(newTrack: MediaStreamTrack): Promise<void> {
    if (!this.pc) return;
    const audioSender = this.pc.getSenders().find((s) => s.track?.kind === 'audio');
    if (audioSender) {
      await audioSender.replaceTrack(newTrack);
    }
  }

  public async leave(): Promise<void> {
    const oldSessionId = this.sessionId;
    this.sessionId = null;

    if (this.unsubAnswer) {
      this.unsubAnswer();
      this.unsubAnswer = null;
    }
    if (this.unsubHostCandidates) {
      this.unsubHostCandidates();
      this.unsubHostCandidates = null;
    }
    if (this.pc) {
      try {
        this.pc.ontrack = null;
        this.pc.onicecandidate = null;
        this.pc.onconnectionstatechange = null;
        this.pc.oniceconnectionstatechange = null;
        this.pc.close();
      } catch {}
      this.pc = null;
    }
    this.onHostStream?.(null);

    if (oldSessionId) {
      try {
        await remove(ref(rtdb, `${this.basePath}/guest`)).catch(() => {});
        await remove(ref(rtdb, `${this.basePath}/guestCandidates/${oldSessionId}`)).catch(() => {});
      } catch {}
    }
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.leave().catch(() => {});
    if (this.unsubMeta) {
      this.unsubMeta();
      this.unsubMeta = null;
    }
  }
}
