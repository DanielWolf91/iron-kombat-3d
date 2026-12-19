import { createEmptyInput } from '../engine/input.ts';
import type { InputState } from '../engine/types.ts';

export type P2PStatus = 'DISCONNECTED' | 'HOST_WAITING' | 'GUEST_READY' | 'CONNECTED' | 'ERROR';

function encodeSdp(desc: RTCSessionDescriptionInit): string {
  return btoa(unescape(encodeURIComponent(JSON.stringify(desc))));
}

function decodeSdp(code: string): RTCSessionDescriptionInit {
  const clean = code.trim().replace(/^#?join=/, '');
  return JSON.parse(decodeURIComponent(escape(atob(clean)))) as RTCSessionDescriptionInit;
}

export class P2PManager {
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private remoteInput: InputState = createEmptyInput();
  private status: P2PStatus = 'DISCONNECTED';
  private role: 'HOST' | 'GUEST' | null = null;
  private onStatus?: (s: P2PStatus, detail?: string) => void;

  constructor(onStatus?: (s: P2PStatus, detail?: string) => void) {
    this.onStatus = onStatus;
  }

  getStatus(): P2PStatus {
    return this.status;
  }

  getRole(): 'HOST' | 'GUEST' | null {
    return this.role;
  }

  isConnected(): boolean {
    return this.status === 'CONNECTED' && this.dc?.readyState === 'open';
  }

  getRemoteInput(): InputState {
    return { ...this.remoteInput };
  }

  sendLocalInput(input: InputState): void {
    if (this.dc?.readyState === 'open') {
      try {
        this.dc.send(JSON.stringify(input));
      } catch {
        // ignore transient send errors
      }
    }
  }

  private setStatus(s: P2PStatus, detail?: string): void {
    this.status = s;
    this.onStatus?.(s, detail);
  }

  private setupPeer(): RTCPeerConnection {
    this.disconnect();
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
    });
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') this.setStatus('CONNECTED', 'Połączono P2P!');
      else if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
        this.setStatus('DISCONNECTED', 'Połączenie zerwane');
      }
    };
    this.pc = pc;
    return pc;
  }

  private bindChannel(dc: RTCDataChannel): void {
    this.dc = dc;
    dc.onopen = () => this.setStatus('CONNECTED', 'Połączono P2P!');
    dc.onclose = () => this.setStatus('DISCONNECTED', 'Kanał zamknięty');
    dc.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.data)) as Partial<InputState>;
        this.remoteInput = { ...createEmptyInput(), ...parsed };
      } catch {
        // ignore malformed packet
      }
    };
  }

  private waitIceComplete(pc: RTCPeerConnection): Promise<void> {
    if (pc.iceGatheringState === 'complete') return Promise.resolve();
    return new Promise((resolve) => {
      const done = () => {
        pc.removeEventListener('icegatheringstatechange', onChange);
        resolve();
      };
      const onChange = () => {
        if (pc.iceGatheringState === 'complete') done();
      };
      pc.addEventListener('icegatheringstatechange', onChange);
      window.setTimeout(done, 2500);
    });
  }

  async createHostOffer(): Promise<string> {
    this.role = 'HOST';
    const pc = this.setupPeer();
    this.bindChannel(pc.createDataChannel('selloken-input', { ordered: false, maxRetransmits: 0 }));
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await this.waitIceComplete(pc);
    this.setStatus('HOST_WAITING', 'Wyślij kod zaproszenia do znajomego');
    return pc.localDescription ? encodeSdp(pc.localDescription) : '';
  }

  async acceptGuestAnswer(answerCode: string): Promise<void> {
    if (!this.pc) throw new Error('Brak aktywnego pokoju hosta');
    const desc = decodeSdp(answerCode);
    await this.pc.setRemoteDescription(desc);
  }

  async joinHostOffer(offerCode: string): Promise<string> {
    this.role = 'GUEST';
    const pc = this.setupPeer();
    pc.ondatachannel = (ev) => this.bindChannel(ev.channel);
    const offer = decodeSdp(offerCode);
    await pc.setRemoteDescription(offer);
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    await this.waitIceComplete(pc);
    this.setStatus('GUEST_READY', 'Odeślij kod odpowiedzi do hosta');
    return pc.localDescription ? encodeSdp(pc.localDescription) : '';
  }

  disconnect(): void {
    try { this.dc?.close(); } catch { /* noop */ }
    try { this.pc?.close(); } catch { /* noop */ }
    this.dc = null;
    this.pc = null;
    this.remoteInput = createEmptyInput();
    if (this.status !== 'DISCONNECTED') this.setStatus('DISCONNECTED');
  }
}
