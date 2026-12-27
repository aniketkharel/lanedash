export class InMemoryDuelBus {
  constructor({ clock = () => Date.now() } = {}) {
    this.clock = clock;
    this.host = null;
    this.guest = null;
    this.queue = [];
    this.latencyMs = 0;
    this.offline = { host: false, guest: false };
    this.presence = { host: null, guest: null };
    this.stats = { hostStateSent: 0, hostInputSent: 0, guestInputSent: 0, guestStateSent: 0, delivered: 0, dropped: 0, controls: 0 };
    this.denyGuestState = true;
  }

  attachHost(endpoint) {
    this.host = endpoint;
    this.host.callbacks.onStatus?.('connected');
    this.broadcastPresence();
  }

  attachGuest(endpoint) {
    this.guest = endpoint;
    this.guest.callbacks.onStatus?.('connected');
    this.broadcastPresence();
  }

  detachHost() {
    this.host = null;
    this.presence.host = null;
    this.broadcastPresence();
  }

  detachGuest() {
    this.guest = null;
    this.presence.guest = null;
    this.broadcastPresence();
  }

  setPresence(role, payload) {
    this.presence[role] = payload;
    this.broadcastPresence();
  }

  broadcastPresence() {
    const state = Object.fromEntries(Object.entries(this.presence).filter(([, value]) => value !== null));
    for (const role of ['host', 'guest']) {
      const endpoint = this[role];
      if (!endpoint || this.offline[role]) continue;
      endpoint.callbacks.onPresence?.(state);
    }
  }

  setOffline(role, offline) {
    this.offline[role] = Boolean(offline);
    const endpoint = this[role];
    if (endpoint) endpoint.callbacks.onStatus?.(offline ? 'disconnected' : 'connected');
  }

  route(from, kind, packet) {
    if (from === 'guest' && kind === 'state') {
      this.stats.guestStateSent += 1;
      if (this.denyGuestState) return Promise.reject(new Error('forbidden'));
    }
    if (from === 'host' && kind === 'state') this.stats.hostStateSent += 1;
    if (from === 'host' && kind === 'input') this.stats.hostInputSent += 1;
    if (from === 'guest' && kind === 'input') this.stats.guestInputSent += 1;
    if (packet?.type && !['STATE', 'EVENTS', 'INPUT', 'ROUND_ACK', 'ROUND_PREPARE', 'ROUND_START', 'ROUND_END', 'MATCH_END', 'KEYFRAME', 'RESYNC', 'ABORT', 'REMATCH_REQUEST'].includes(packet.type)) this.stats.controls += 1;
    if (this.offline[from]) {
      this.stats.dropped += 1;
      return Promise.resolve('dropped');
    }
    const to = from === 'host' ? 'guest' : 'host';
    const deliverAt = this.clock() + this.latencyMs;
    if (this.latencyMs <= 0) this.deliver(to, kind, packet);
    else this.queue.push({ deliverAt, to, kind, packet });
    return Promise.resolve('ok');
  }

  deliver(role, kind, packet) {
    if (this.offline[role]) {
      this.stats.dropped += 1;
      return;
    }
    const endpoint = this[role];
    if (!endpoint) return;
    this.stats.delivered += 1;
    if (kind === 'state') endpoint.callbacks.onState?.(packet);
    else endpoint.callbacks.onInput?.(packet);
  }

  pump(now = this.clock()) {
    if (!this.queue.length) return;
    const due = [];
    this.queue = this.queue.filter((item) => {
      if (item.deliverAt <= now) {
        due.push(item);
        return false;
      }
      return true;
    });
    for (const item of due.sort((a, b) => a.deliverAt - b.deliverAt)) this.deliver(item.to, item.kind, item.packet);
  }

  hostEndpoint() {
    const bus = this;
    return {
      callbacks: {},
      async open(callbacks) {
        this.callbacks = callbacks;
        bus.attachHost(this);
      },
      sendState(packet) {
        return bus.route('host', 'state', packet);
      },
      sendInput(packet) {
        return bus.route('host', 'input', packet);
      },
      async trackPresence(payload) {
        bus.setPresence('host', payload);
      },
      async close() {
        bus.detachHost();
      },
    };
  }

  guestEndpoint() {
    const bus = this;
    return {
      callbacks: {},
      async open(callbacks) {
        this.callbacks = callbacks;
        bus.attachGuest(this);
      },
      sendState(packet) {
        return Promise.reject(new Error('guest cannot publish authoritative state'));
      },
      sendInput(packet) {
        return bus.route('guest', 'input', packet);
      },
      async trackPresence(payload) {
        bus.setPresence('guest', payload);
      },
      async close() {
        bus.detachGuest();
      },
    };
  }
}
