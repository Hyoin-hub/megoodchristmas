// Dual-Transport Real-Time Sync Layer
// 1. BroadcastChannel: instant zero-latency sync across tabs on the same PC (great for testing & local demo)
// 2. PeerJS (WebRTC): multi-device sync across TV and 30+ smartphones via QR code

class SyncTransport {
  constructor() {
    this.roomId = null;
    this.isHost = false;
    this.channel = null;
    this.peer = null;
    this.connections = new Map(); // host: peerId -> DataConnection
    this.hostConn = null; // client: DataConnection to host
    this.pendingMessages = []; // client: queued messages until hostConn opens
    this.retryTimer = null;
    this.onMessageCb = null;
    this.onStatusCb = null;
    this.onClientConnectCb = null;
  }

  getPeerId(roomId) {
    return `pungmul-xmas-${roomId}`;
  }

  initHost(roomId, onMessage, onStatus, onClientConnect) {
    this.cleanup();
    this.roomId = roomId;
    this.isHost = true;
    this.onMessageCb = onMessage;
    this.onStatusCb = onStatus;
    this.onClientConnectCb = onClientConnect || null;

    // 1. BroadcastChannel for same-browser tabs
    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(`pungmul_${roomId}`);
      this.channel.onmessage = (ev) => {
        if (ev.data && ev.data.__from === 'client') {
          this.onMessageCb && this.onMessageCb(ev.data.payload, ev.data.senderId);
        }
      };
    }

    // 2. PeerJS for external smartphones
    if (typeof Peer !== 'undefined') {
      try {
        this.peer = new Peer(this.getPeerId(roomId), { debug: 1 });
        this.peer.on('open', (id) => {
          this.onStatusCb && this.onStatusCb('ready', `방 코드 ${roomId} 연결 준비 완료`);
        });
        this.peer.on('connection', (conn) => {
          conn.on('open', () => {
            this.connections.set(conn.peer, conn);
            this.onClientConnectCb && this.onClientConnectCb(conn);
          });
          conn.on('data', (data) => {
            if (data && data.payload) {
              this.onMessageCb && this.onMessageCb(data.payload, data.senderId || conn.peer);
            }
          });
          conn.on('close', () => {
            this.connections.delete(conn.peer);
          });
        });
        this.peer.on('error', (err) => {
          console.warn('PeerJS Host error:', err);
          this.onStatusCb && this.onStatusCb('local-only', '로컬 탭 모드 활성 (인터넷/WebRTC 제한 시)');
        });
      } catch (e) {
        this.onStatusCb && this.onStatusCb('local-only', '로컬 탭 모드');
      }
    } else {
      this.onStatusCb && this.onStatusCb('local-only', '로컬 탭 모드');
    }
  }

  initClient(roomId, clientId, onMessage, onStatus) {
    this.cleanup();
    this.roomId = roomId;
    this.isHost = false;
    this.clientId = clientId;
    this.onMessageCb = onMessage;
    this.onStatusCb = onStatus;

    // 1. BroadcastChannel (same-browser tabs)
    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(`pungmul_${roomId}`);
      this.channel.onmessage = (ev) => {
        if (ev.data && ev.data.__from === 'host') {
          this.onMessageCb && this.onMessageCb(ev.data.payload);
        }
      };
    }

    // 2. PeerJS (cross-device WebRTC)
    if (typeof Peer !== 'undefined') {
      this.onStatusCb && this.onStatusCb('connecting', '방 연결 중...');
      try {
        this.peer = new Peer({ debug: 1 });
        const connectToHost = () => {
          if (!this.peer || this.peer.destroyed) return;
          const conn = this.peer.connect(this.getPeerId(roomId), { reliable: true });
          conn.on('open', () => {
            this.hostConn = conn;
            if (this.retryTimer) {
              clearTimeout(this.retryTimer);
              this.retryTimer = null;
            }
            // Flush any queued messages sent before WebRTC DataChannel opened
            while (this.pendingMessages.length > 0) {
              const payload = this.pendingMessages.shift();
              conn.send({ senderId: this.clientId, payload });
            }
            this.onStatusCb && this.onStatusCb('connected', '실시간 연결 완료');
          });
          conn.on('data', (data) => {
            if (data && data.payload) {
              this.onMessageCb && this.onMessageCb(data.payload);
            }
          });
          conn.on('close', () => {
            this.hostConn = null;
            this.onStatusCb && this.onStatusCb('disconnected', '연결이 끊어졌습니다 (재연결 중...)');
            this.retryTimer = setTimeout(connectToHost, 2000);
          });
          conn.on('error', () => {
            this.onStatusCb && this.onStatusCb('disconnected', '연결 대기 중...');
          });
        };

        this.peer.on('open', connectToHost);
        this.peer.on('error', (err) => {
          if (err && err.type === 'peer-unavailable') {
            this.onStatusCb && this.onStatusCb('error', '방을 찾을 수 없습니다 (방 코드 확인)');
          } else {
            this.onStatusCb && this.onStatusCb('disconnected', '연결 재시도 중...');
          }
        });
      } catch (e) {
        this.onStatusCb && this.onStatusCb('local-only', '로컬 연결 모드');
      }
    } else if (this.channel) {
      this.onStatusCb && this.onStatusCb('connected', '연결됨 (로컬)');
    }
  }

  broadcast(payload) {
    if (!this.isHost) return;
    if (this.channel) {
      this.channel.postMessage({ __from: 'host', payload });
    }
    this.connections.forEach((conn) => {
      if (conn.open) {
        conn.send({ payload });
      }
    });
  }

  sendToHost(payload) {
    if (this.isHost) return;
    const msg = { __from: 'client', senderId: this.clientId, payload };
    if (this.channel) {
      this.channel.postMessage(msg);
    }
    if (this.hostConn && this.hostConn.open) {
      this.hostConn.send({ senderId: this.clientId, payload });
    } else {
      // Keep latest control messages queued until hostConn opens
      if (this.pendingMessages.length > 20) {
        this.pendingMessages.shift();
      }
      this.pendingMessages.push(payload);
    }
  }

  cleanup() {
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    this.pendingMessages = [];
    if (this.channel) {
      this.channel.close();
      this.channel = null;
    }
    if (this.hostConn) {
      this.hostConn.close();
      this.hostConn = null;
    }
    this.connections.forEach((c) => c.close());
    this.connections.clear();
    if (this.peer) {
      this.peer.destroy();
      this.peer = null;
    }
  }
}

window.syncTransport = new SyncTransport();
