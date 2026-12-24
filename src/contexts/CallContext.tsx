import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import api from "../utils/axios";
import { endpoints } from "../constant/constant";
import type { BaseUserInfo } from "../constant/types";
import { useSocket } from "./SocketBaseContext";
import type { ChatsListType } from "../types/chat";
import { useUsersInChat } from "./chatListContext";
import { createCallLog } from "../services/chat-service";
import { getUserPublicInfo } from "../utils/token";
import type { CallRecord } from "../constant/messages";


export type CallState =
  | "idle"
  | "calling"
  | "ringing"
  | "connecting"
  | "active"
  | "ended";

export type CallKind = "audio" | "video";

/**
 * Incoming invites only carry the caller's id, so names/pictures are optional
 * and filled in from the chat list when that user is already known locally.
 */
export interface CallPeer {
  _id: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  profilePicture?: string;
}

interface CallContextType {
  state: CallState;
  callId: string | null;
  peer: CallPeer | null;
  roomId: string | null;
  kind: CallKind;
  isMuted: boolean;
  isIncoming: boolean;
  error: string | null;
  /** The connection was lost for a moment, and the call waits for it to come back. */
  isReconnecting: boolean;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  startCall: (user: BaseUserInfo, roomId: string, kind?: CallKind) => Promise<void>;
  acceptCall: () => Promise<void>;
  rejectCall: () => void;
  endCall: () => void;
  toggleMute: () => void;
  clearError: () => void;
  /** The last call, once it is saved, so that an open chat can show it. */
  latestCallLog: SavedCall | null;
}

/** Payloads as emitted by the backend socket layer. */
interface CallInvitePayload {
  from?: string;
  toUserId?: string;
  roomId?: string;
  callId?: string;
  kind?: string;
}

interface CallIdPayload {
  callId?: string;
  from?: string;
  toUserId?: string;
}

interface SdpPayload {
  callId?: string;
  sdp?: RTCSessionDescriptionInit;
}

interface IcePayload {
  callId?: string;
  candidate?: RTCIceCandidateInit | null;
}

const CallContext = createContext<CallContextType | undefined>(undefined);

// Matches the backend's STUN list, used when /api/call/ice-servers is unreachable.
const FALLBACK_ICE_SERVERS: RTCIceServer[] = [
  { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] },
];

// How long a call waits for a lost connection. Browsers often recover by themselves.
const RECONNECT_MS = 10_000;

type SavedCall = Pick<CallRecord, "roomId" | "callId">;

/** How a call ended, for the call history. */
type CallOutcome = Pick<CallRecord, "status" | "endedBy">;

const createCallId = (): string =>
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `call-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

const requestMicrophone = async (kind: CallKind): Promise<MediaStream> => {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new DOMException("getUserMedia is not available", "NotSupportedError");
  }

  // Video is just extra tracks on the same connection.
  return navigator.mediaDevices.getUserMedia({
    audio: true,
    video: kind === "video",
  });
};

const describeMediaError = (err: unknown): string => {
  const name = (err as { name?: string } | null)?.name ?? "";

  switch (name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
      return "Microphone access was blocked. Allow microphone permission in your browser and try again.";
    case "NotFoundError":
    case "DevicesNotFoundError":
      return "No microphone was found. Connect a microphone and try again.";
    case "NotReadableError":
    case "TrackStartError":
      return "Your microphone is already in use by another app. Close it and try again.";
    case "NotSupportedError":
      return "Calls are not supported in this browser or on an insecure connection.";
    default:
      return "Could not access your microphone. Please try again.";
  }
};

const stopStream = (stream: MediaStream | null) => {
  stream?.getTracks().forEach((track) => track.stop());
};

const CallProvider = ({ children }: { children: ReactNode }) => {
  const { socket } = useSocket();
  const { usersInChat } = useUsersInChat();

  const [state, setState] = useState<CallState>("idle");
  const [callId, setCallId] = useState<string | null>(null);
  const [peer, setPeer] = useState<CallPeer | null>(null);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [kind, setKind] = useState<CallKind>("audio");
  const [isMuted, setIsMuted] = useState(false);
  const [isIncoming, setIsIncoming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const hasRemoteDescriptionRef = useRef(false);

  // Mirror of the call state, readable from socket handlers without stale closures.
  const callIdRef = useRef<string | null>(null);
  const peerIdRef = useRef<string | null>(null);
  const roomIdRef = useRef<string | null>(null);
  const stateRef = useRef<CallState>("idle");
  const kindRef = useRef<CallKind>("audio");
  const isIncomingRef = useRef(false);
  const startedAtRef = useRef<Date | null>(null);
  const connectedAtRef = useRef<Date | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const chatsRef = useRef<ChatsListType[]>(usersInChat);
  useEffect(() => {
    chatsRef.current = usersInChat;
  }, [usersInChat]);

  const [latestCallLog, setLatestCallLog] = useState<SavedCall | null>(null);
  const [isReconnecting, setIsReconnecting] = useState(false);

  const setPhase = useCallback((next: CallState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const resolvePeer = useCallback((userId: string, chatRoomId: string): CallPeer => {
    const chat = chatsRef.current.find((item) => item.roomId === chatRoomId);
    const match =
      chat?.allMembers?.find((member) => member._id === userId) ??
      (chat?.user?._id === userId ? chat.user : undefined);

    return match ? { ...match } : { _id: userId };
  }, []);

  /** Releases every local resource. Safe to call when no call is running. */
  const teardown = useCallback(() => {
    const pc = pcRef.current;
    if (pc) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.onconnectionstatechange = null;
      try {
        pc.close();
      } catch {
        // already closed
      }
      pcRef.current = null;
    }

    stopStream(localStreamRef.current);
    localStreamRef.current = null;
    remoteStreamRef.current = null;
    pendingCandidatesRef.current = [];
    hasRemoteDescriptionRef.current = false;

    if (audioRef.current) audioRef.current.srcObject = null;

    clearTimeout(reconnectTimerRef.current);
    setIsReconnecting(false);

    startedAtRef.current = null;
    connectedAtRef.current = null;
    callIdRef.current = null;
    peerIdRef.current = null;
    roomIdRef.current = null;

    setLocalStream(null);
    setRemoteStream(null);
    setCallId(null);
    setIsMuted(false);
    // `peer`, `roomId`, `kind` and `isIncoming` survive so the ended screen
    // can still say who called; they are cleared when the call is dismissed.
  }, []);

  /**
   * Saves the running call to the history. Both sides do, in case one is gone,
   * and the server keeps the first report. Call it before teardown().
   */
  const saveCallLog = useCallback(async ({ status, endedBy }: CallOutcome) => {
    const roomId = roomIdRef.current;
    const callId = callIdRef.current;
    const otherId = peerIdRef.current;
    const myId = getUserPublicInfo()?.id;
    if (!roomId || !callId || !otherId || !myId) return;

    const isIncoming = isIncomingRef.current;
    const endedAt = new Date();
    const connectedAt = connectedAtRef.current;

    try {
      const saved = await createCallLog({
        roomId,
        callId,
        kind: kindRef.current,
        callerId: isIncoming ? otherId : myId,
        peerId: isIncoming ? myId : otherId,
        direction: isIncoming ? "incoming" : "outgoing",
        status: connectedAt ? "connected" : status,
        durationSec: connectedAt ? Math.round((endedAt.getTime() - connectedAt.getTime()) / 1000) : undefined,
        startedAt: startedAtRef.current ?? endedAt,
        endedAt,
        endedBy,
      });
      setLatestCallLog(saved);
    } catch (err) {
      console.error("[CallLog] Failed to persist call log:", err);
    }
  }, []);

  /** Tears the call down locally, optionally tells the peer why, and saves it when it has an outcome. */
  const finish = useCallback(
    (
      message: string | null,
      notify: "none" | "call:end" | "call:cancel" | "call:reject" = "none",
      outcome?: CallOutcome,
    ) => {
      const activeCallId = callIdRef.current;
      const activePeerId = peerIdRef.current;
      const wasIdle = stateRef.current === "idle";

      if (outcome) void saveCallLog(outcome);

      teardown();

      if (notify !== "none" && activeCallId && activePeerId) {
        socket.emit(notify, { toUserId: activePeerId, callId: activeCallId });
      }

      if (wasIdle) return;

      setPhase("ended");
      setError(message);
    },
    [socket, teardown, setPhase, saveCallLog],
  );

  /** Closes the call screen without a word: for the finished call, or one that another tab took. */
  const dismiss = useCallback(() => {
    teardown();
    setPeer(null);
    setRoomId(null);
    setIsIncoming(false);
    setPhase("idle");
    setError(null);
  }, [teardown, setPhase]);

  const fetchIceServers = useCallback(async (): Promise<RTCIceServer[]> => {
    try {
      const res = await api.get(endpoints.getIceServers);
      const servers = res.data?.iceServers;
      if (Array.isArray(servers) && servers.length > 0) {
        return servers as RTCIceServer[];
      }
    } catch (err) {
      console.warn("Could not load ICE servers, falling back to STUN", err);
    }

    return FALLBACK_ICE_SERVERS;
  }, []);

  const attachLocalTracks = useCallback((pc: RTCPeerConnection, stream: MediaStream) => {
    stream.getTracks().forEach((track) => pc.addTrack(track, stream));
  }, []);

  const playRemoteAudio = useCallback((stream: MediaStream) => {
    const element = audioRef.current;
    if (!element) return;

    element.srcObject = stream;
    element.play().catch(() => {
      // Autoplay can be blocked until the user interacts with the page.
    });
  }, []);

  // Play the caller's own mic back to them so they can hear themselves. This is
  // used for outgoing calls; incoming calls already receive the remote stream on
  // the same element via playRemoteAudio.
  const playLocalAudio = useCallback((stream: MediaStream) => {
    const element = audioRef.current;
    if (!element) return;

    // Stop whatever is currently playing before switching to a new source so the
    // previous track (e.g. the remote stream) doesn't keep bleeding through.
    element.pause();
    element.srcObject = stream;
    element.play().catch(() => {
      // Autoplay can be blocked until the user interacts with the page.
      // The call overlay/TS feedback stands on its own.
    });
  }, []);

  // Route the local mic back to the caller's own <audio> element while the call
  // is active, so they can always hear themselves. Incoming calls get the remote
  // stream on the same element via playRemoteAudio.
  useEffect(() => {
    const element = audioRef.current;
    if (!element || !localStreamRef.current) return;

    // Only route local audio while the call is actually ongoing (active or
    // ringing/calling); avoid late-stale streams when the call ends.
    if (stateRef.current !== "active" && stateRef.current !== "ringing" && stateRef.current !== "calling") {
      return;
    }

    element.srcObject = localStreamRef.current;
    element.play().catch(() => {
      // Autoplay gating; the overlay still shows guidance to the user.
    });

    return () => {
      element.pause();
      element.srcObject = null;
    };
  }, []);

  const wirePeerConnection = useCallback(
    (pc: RTCPeerConnection, activeCallId: string) => {
      pc.onicecandidate = (event) => {
        const activePeerId = peerIdRef.current;
        if (!activePeerId) return;

        // A null candidate marks the end of candidates; forward it so the
        // peer can finish gathering too.
        socket.emit("webrtc:ice", {
          toUserId: activePeerId,
          callId: activeCallId,
          candidate: event.candidate ? event.candidate.toJSON() : null,
        });
      };

      pc.ontrack = (event) => {
        const inbound = event.streams[0];

        if (inbound) {
          remoteStreamRef.current = inbound;
          setRemoteStream(inbound);

          // Remote track arrived: the call is now live. Route the local mic back
          // to the caller (they hear themselves) and start the remote stream.
          if (localStreamRef.current) {
            playLocalAudio(localStreamRef.current);
          }
          playRemoteAudio(inbound);
          return;
        }

        const stream = remoteStreamRef.current ?? new MediaStream();
        stream.addTrack(event.track);
        remoteStreamRef.current = stream;
        setRemoteStream(stream);
        playRemoteAudio(stream);
      };

      pc.onconnectionstatechange = () => {
        // Ignore events from a connection that has already been replaced.
        if (pcRef.current !== pc) return;

        if (pc.connectionState === "connected") {
          clearTimeout(reconnectTimerRef.current);
          setIsReconnecting(false);
          connectedAtRef.current ??= new Date();
          setPhase("active");
          return;
        }

        if (pc.connectionState === "failed") {
          finish("Connection failed. Please try again.", "call:end", { status: "error", endedBy: "system" });
          return;
        }

        if (pc.connectionState === "disconnected") {
          setIsReconnecting(true);
          clearTimeout(reconnectTimerRef.current);
          reconnectTimerRef.current = setTimeout(() => {
            finish("Connection lost. The call has ended.", "call:end", { status: "error", endedBy: "system" });
          }, RECONNECT_MS);
        }
      };
    },
    [socket, playRemoteAudio, playLocalAudio, finish, setPhase],
  );

  const addRemoteCandidate = useCallback(
    async (candidate: RTCIceCandidateInit) => {
      const pc = pcRef.current;
      if (!pc) return;

      // Candidates that race ahead of the remote description are queued.
      if (!hasRemoteDescriptionRef.current) {
        pendingCandidatesRef.current.push(candidate);
        return;
      }

      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (err) {
        console.warn("Failed to add remote ICE candidate", err);
      }
    },
    [],
  );

  const flushPendingCandidates = useCallback(async () => {
    const pc = pcRef.current;
    if (!pc) return;

    const queued = pendingCandidatesRef.current;
    pendingCandidatesRef.current = [];

    for (const candidate of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (err) {
        console.warn("Failed to flush queued ICE candidate", err);
      }
    }
  }, []);

  const applyRemoteDescription = useCallback(
    async (description: RTCSessionDescriptionInit): Promise<boolean> => {
      const pc = pcRef.current;
      if (!pc) return false;

      try {
        await pc.setRemoteDescription(new RTCSessionDescription(description));
        hasRemoteDescriptionRef.current = true;
        await flushPendingCandidates();
        return true;
      } catch (err) {
        console.error("Failed to apply remote description", err);
        return false;
      }
    },
    [flushPendingCandidates],
  );

  const startCall = useCallback(
    async (user: BaseUserInfo, targetRoomId: string, callKind: CallKind = "audio") => {
      // Ignore if a call is already in flight; "ended" can start a new one.
      if (stateRef.current !== "idle" && stateRef.current !== "ended") return;

      const nextCallId = createCallId();

      callIdRef.current = nextCallId;
      peerIdRef.current = user._id;
      roomIdRef.current = targetRoomId;
      kindRef.current = callKind;
      isIncomingRef.current = false;
      startedAtRef.current = new Date();
      connectedAtRef.current = null;

      setCallId(nextCallId);
      setPeer({ ...user });
      setRoomId(targetRoomId);
      setKind(callKind);
      setIsIncoming(false);
      setIsMuted(false);
      setError(null);
      setPhase("calling");

      // Fetch ICE servers while the permission prompt is up.
      const iceServersPromise = fetchIceServers();

      let stream: MediaStream;
      try {
        stream = await requestMicrophone(callKind);
      } catch (err) {
        finish(describeMediaError(err));
        return;
      }

      // Hung up while the permission prompt was open.
      if (callIdRef.current !== nextCallId) {
        stopStream(stream);
        return;
      }

      const iceServers = await iceServersPromise;
      if (callIdRef.current !== nextCallId) {
        stopStream(stream);
        return;
      }

      localStreamRef.current = stream;
      setLocalStream(stream);

      const pc = new RTCPeerConnection({ iceServers });
      pcRef.current = pc;
      attachLocalTracks(pc, stream);
      wirePeerConnection(pc, nextCallId);

      socket.emit("call:invite", {
        toUserId: user._id,
        roomId: targetRoomId,
        callId: nextCallId,
        kind: callKind,
      });
    },
    [
      fetchIceServers,
      finish,
      setPhase,
      socket,
      attachLocalTracks,
      wirePeerConnection,
    ],
  );

  const acceptCall = useCallback(async () => {
    if (stateRef.current !== "ringing") return;

    const activeCallId = callIdRef.current;
    const activePeerId = peerIdRef.current;
    const callKind = kindRef.current;
    if (!activeCallId || !activePeerId) return;

    setError(null);

    const iceServersPromise = fetchIceServers();

    let stream: MediaStream;
    try {
      stream = await requestMicrophone(callKind);
    } catch (err) {
      // Tell the caller we cannot pick up instead of leaving it ringing.
      socket.emit("call:reject", { toUserId: activePeerId, callId: activeCallId });
      finish(describeMediaError(err));
      return;
    }

    if (callIdRef.current !== activeCallId) {
      stopStream(stream);
      return;
    }

    const iceServers = await iceServersPromise;
    if (callIdRef.current !== activeCallId) {
      stopStream(stream);
      return;
    }

    localStreamRef.current = stream;
    setLocalStream(stream);

    const pc = new RTCPeerConnection({ iceServers });
    pcRef.current = pc;
    attachLocalTracks(pc, stream);
    wirePeerConnection(pc, activeCallId);

    // The caller creates and sends the offer once it sees this accept.
    setPhase("connecting");
    socket.emit("call:accept", { toUserId: activePeerId, callId: activeCallId });
  }, [attachLocalTracks, fetchIceServers, finish, setPhase, socket, wirePeerConnection]);

  const rejectCall = useCallback(() => {
    if (stateRef.current !== "ringing") return;
    finish(null, "call:reject", { status: "declined", endedBy: "self" });
  }, [finish]);

  const endCall = useCallback(() => {
    switch (stateRef.current) {
      case "idle":
        return;
      case "ended":
        // The button closes the screen of a finished call.
        dismiss();
        return;
      case "ringing":
        rejectCall();
        return;
      case "calling":
        finish(null, "call:cancel", { status: "cancelled", endedBy: "self" });
        return;
      default:
        finish(null, "call:end", { status: "ended-while-connecting", endedBy: "self" });
    }
  }, [finish, dismiss, rejectCall]);

  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current;
    const audioTrack = stream?.getAudioTracks()[0];
    if (!audioTrack) return;

    audioTrack.enabled = !audioTrack.enabled;
    setIsMuted(!audioTrack.enabled);
  }, []);

  const clearError = useCallback(() => setError(null), []);

  // Socket listeners are registered once and always read the refs above.
  useEffect(() => {
    const isCurrentCall = (payload: { callId?: string }) =>
      !!payload?.callId && payload.callId === callIdRef.current;

    const onInvite = (payload: CallInvitePayload) => {
      const from = payload?.from;
      const incomingRoomId = payload?.roomId;
      const incomingCallId = payload?.callId;
      if (!from || !incomingRoomId || !incomingCallId) return;

      const busy =
        stateRef.current === "calling" ||
        stateRef.current === "ringing" ||
        stateRef.current === "connecting" ||
        stateRef.current === "active";

      if (busy) {
        // Already on a call: decline instead of dropping the invite silently.
        socket.emit("call:reject", { toUserId: from, callId: incomingCallId });
        return;
      }

      callIdRef.current = incomingCallId;
      peerIdRef.current = from;
      roomIdRef.current = incomingRoomId;
      kindRef.current = payload.kind === "video" ? "video" : "audio";
      isIncomingRef.current = true;
      startedAtRef.current = new Date();
      connectedAtRef.current = null;

      setCallId(incomingCallId);
      setPeer(resolvePeer(from, incomingRoomId));
      setRoomId(incomingRoomId);
      setKind(kindRef.current);
      setIsIncoming(true);
      setIsMuted(false);
      setError(null);
      setPhase("ringing");
    };

    const onAccept = async (payload: CallIdPayload) => {
      if (!isCurrentCall(payload)) return;
      if (stateRef.current !== "calling") return;

      const pc = pcRef.current;
      const activePeerId = peerIdRef.current;
      if (!pc || !activePeerId) return;

      setPhase("connecting");

      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        // Hung up while negotiating.
        if (!isCurrentCall(payload)) return;

        socket.emit("webrtc:offer", {
          toUserId: activePeerId,
          callId: payload.callId,
          sdp: pc.localDescription,
        });
      } catch (err) {
        console.error("Failed to create the call offer", err);
        finish("Could not start the call.", "call:end");
      }
    };

    const onOffer = async (payload: SdpPayload) => {
      if (!isCurrentCall(payload) || !payload.sdp) return;

      const pc = pcRef.current;
      if (!pc) return;

      if (stateRef.current !== "connecting" && stateRef.current !== "active") return;

      const applied = await applyRemoteDescription(payload.sdp);
      if (!applied) {
        finish("Could not establish the call.", "call:end");
        return;
      }

      const activePeerId = peerIdRef.current;
      if (!activePeerId) return;

      try {
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);

        if (!isCurrentCall(payload)) return;

        socket.emit("webrtc:answer", {
          toUserId: activePeerId,
          callId: payload.callId,
          sdp: pc.localDescription,
        });
      } catch (err) {
        console.error("Failed to answer the call", err);
        finish("Could not establish the call.", "call:end");
      }
    };

    const onAnswer = async (payload: SdpPayload) => {
      if (!isCurrentCall(payload) || !payload.sdp) return;

      const applied = await applyRemoteDescription(payload.sdp);
      if (!applied) finish("Could not establish the call.", "call:end");
    };

    const onIce = (payload: IcePayload) => {
      if (!isCurrentCall(payload)) return;
      if (!payload.candidate) return; // end-of-candidates marker
      void addRemoteCandidate(payload.candidate);
    };

    // The other side, or the server, ended this call.
    const endedWith = (message: string, outcome: CallOutcome) => (payload: CallIdPayload) => {
      if (isCurrentCall(payload)) finish(message, "none", outcome);
    };
    const onRemoteReject = endedWith("Call declined.", { status: "declined", endedBy: "peer" });
    const onRemoteCancel = endedWith("Call cancelled.", { status: "cancelled", endedBy: "peer" });
    const onRemoteEnd = endedWith("Call ended.", { status: "ended-while-connecting", endedBy: "peer" });
    const onBusy = endedWith("They are already on another call.", { status: "declined", endedBy: "peer" });
    const onUnavailable = endedWith("They are offline right now.", { status: "missed", endedBy: "timeout" });
    const onMissed = endedWith("No answer — the call was missed.", { status: "missed", endedBy: "timeout" });

    // Answered or declined in another tab, which also saves the call.
    const onHandled = (payload: CallIdPayload) => {
      if (isCurrentCall(payload) && stateRef.current === "ringing") dismiss();
    };

    // Closing the page hangs up. Otherwise the other side would wait for a reconnect.
    const onPageHide = () => {
      const notify = { calling: "call:cancel", ringing: undefined, connecting: "call:end", active: "call:end" }[
        stateRef.current as string
      ];
      if (notify) socket.emit(notify, { toUserId: peerIdRef.current, callId: callIdRef.current });
    };

    socket.on("call:invite", onInvite);
    socket.on("call:accept", onAccept);
    socket.on("call:reject", onRemoteReject);
    socket.on("call:cancel", onRemoteCancel);
    socket.on("call:end", onRemoteEnd);
    socket.on("call:busy", onBusy);
    socket.on("call:unavailable", onUnavailable);
    socket.on("call:missed", onMissed);
    socket.on("call:handled", onHandled);
    socket.on("webrtc:offer", onOffer);
    socket.on("webrtc:answer", onAnswer);
    socket.on("webrtc:ice", onIce);
    window.addEventListener("pagehide", onPageHide);

    return () => {
      socket.off("call:invite", onInvite);
      socket.off("call:accept", onAccept);
      socket.off("call:reject", onRemoteReject);
      socket.off("call:cancel", onRemoteCancel);
      socket.off("call:end", onRemoteEnd);
      socket.off("call:busy", onBusy);
      socket.off("call:unavailable", onUnavailable);
      socket.off("call:missed", onMissed);
      socket.off("call:handled", onHandled);
      socket.off("webrtc:offer", onOffer);
      socket.off("webrtc:answer", onAnswer);
      socket.off("webrtc:ice", onIce);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [socket, setPhase, finish, dismiss, resolvePeer, applyRemoteDescription, addRemoteCandidate]);

  // Release the microphone, peer connection and audio element on unmount.
  useEffect(() => () => teardown(), [teardown]);

  const value = useMemo<CallContextType>(
    () => ({
      state,
      callId,
      peer,
      roomId,
      kind,
      isMuted,
      isIncoming,
      error,
      isReconnecting,
      localStream,
      remoteStream,
      startCall,
      acceptCall,
      rejectCall,
      endCall,
      toggleMute,
      clearError,
      latestCallLog,
    }),
    [
      state,
      callId,
      peer,
      roomId,
      kind,
      isMuted,
      isIncoming,
      error,
      isReconnecting,
      localStream,
      remoteStream,
      startCall,
      acceptCall,
      rejectCall,
      endCall,
      toggleMute,
      clearError,
      latestCallLog,
    ],
  );

  return (
    <CallContext.Provider value={value}>
      {children}
      <audio ref={audioRef} autoPlay className="hidden" />
    </CallContext.Provider>
  );
};

const useCall = () => {
  const ctx = useContext(CallContext);
  if (!ctx) throw new Error("useCall must be used within CallProvider");
  return ctx;
};

export { CallContext, CallProvider, useCall };
