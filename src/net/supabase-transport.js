const RETRY_DELAYS_MS = [400, 800, 1500, 2500, 4000, 6000, 8000, 10000, 10000, 15000];

function mapChannelStatus(status) {
  if (status === 'SUBSCRIBED') return 'connected';
  if (status === 'TIMED_OUT') return 'timed-out';
  if (status === 'CHANNEL_ERROR') return 'channel-error';
  if (status === 'CLOSED') return 'disconnected';
  return status?.toLowerCase?.() ?? 'unknown';
}

function normalizePresence(presenceState) {
  const entries = [];
  for (const metas of Object.values(presenceState ?? {})) {
    for (const meta of metas ?? []) entries.push({ ...meta });
  }
  return entries;
}

function isRetryableChannelError(status, error) {
  const message = String(error?.message || error || '');
  if (status === 'TIMED_OUT') return true;
  if (/Unauthorized|permission|not have permissions|JWT|RLS/i.test(message)) return false;
  if (/MissingPartition|partition|timed? ?out|network|websocket|Failed to fetch|ECONN|closed|unavailable/i.test(message)) return true;
  return status === 'CHANNEL_ERROR';
}

export function createSupabaseTransport(client, { userId, seat = null } = {}) {
  const channels = { state: null, input: null };
  let callbacks = null;
  let closed = false;
  const subscribed = { state: false, input: false };
  let pendingPresence = null;

  function notifyStatus(status) {
    callbacks?.onStatus?.(mapChannelStatus(status));
  }

  async function disposeChannel(channel) {
    if (!channel) return;
    try {
      await client.removeChannel(channel);
    } catch {
      try {
        await channel.unsubscribe();
      } catch {}
    }
  }

  function startChannel(slot, topic, { presence = false, onPacket = null } = {}) {
    return new Promise((resolve, reject) => {
      let attempt = 0;
      let settled = false;
      let generation = 0;
      let retryScheduled = false;
      let current = null;

      const connect = async (previous = null) => {
        retryScheduled = false;
        if (previous) await disposeChannel(previous);
        if (closed) {
          if (!settled) {
            settled = true;
            reject(new Error('channel closed'));
          }
          return;
        }
        const myGeneration = ++generation;
        const channel = client.channel(topic, {
          config: {
            private: true,
            broadcast: { self: false, ack: false },
            presence: presence ? { key: String(userId || seat || 'member') } : { enabled: false },
          },
        });
        current = channel;
        channels[slot] = channel;
        channel.on('broadcast', { event: 'duel' }, (message) => {
          if (myGeneration !== generation || !message?.payload) return;
          onPacket?.(message.payload);
        });
        if (presence) {
          channel.on('presence', { event: 'sync' }, () => {
            if (myGeneration !== generation) return;
            callbacks?.onPresence?.(normalizePresence(channel.presenceState()));
          });
        }

        const scheduleRetry = (reasonStatus, error) => {
          subscribed[slot] = false;
          if (retryScheduled) return;
          notifyStatus(reasonStatus);
          if (closed) return;
          if (attempt >= RETRY_DELAYS_MS.length || !isRetryableChannelError(reasonStatus, error)) {
            if (!settled) {
              settled = true;
              reject(error || new Error(`channel ${reasonStatus}`));
            }
            return;
          }
          retryScheduled = true;
          const delay = RETRY_DELAYS_MS[attempt];
          attempt += 1;
          window.setTimeout(() => {
            if (closed || myGeneration !== generation) return;
            connect(channel);
          }, delay);
        };

        channel.subscribe((status, error) => {
          if (myGeneration !== generation) return;
          if (status === 'SUBSCRIBED') {
            const wasEstablished = settled;
            subscribed[slot] = true;
            retryScheduled = false;
            attempt = 0;
            notifyStatus(status);
            if (presence && pendingPresence) channel.track(pendingPresence).catch(() => {});
            if (!settled) {
              settled = true;
              resolve(channel);
            } else if (wasEstablished) {
              notifyStatus('connected');
            }
            return;
          }
          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            scheduleRetry(status, error);
            return;
          }
          if (status === 'CLOSED') {
            subscribed[slot] = false;
            notifyStatus(status);
            if (!settled) {
              settled = true;
              reject(error || new Error('channel closed'));
            }
          }
        });
      };

      connect();
    });
  }

  return {
    async open(options) {
      callbacks = options;
      closed = false;
      pendingPresence = null;
      await startChannel('state', options.stateTopic, {
        presence: true, onPacket: (packet) => callbacks?.onState?.(packet),
      });
      if (closed) return;
      if (options.inputTopic) {
        await startChannel('input', options.inputTopic, {
          onPacket: (packet) => callbacks?.onInput?.(packet),
        });
      }
    },
    async sendState(packet) {
      if (closed || !channels.state || !subscribed.state) return 'closed';
      return channels.state.send({ type: 'broadcast', event: 'duel', payload: packet });
    },
    async sendInput(packet) {
      if (closed || !channels.input || !subscribed.input) return 'closed';
      return channels.input.send({ type: 'broadcast', event: 'duel', payload: packet });
    },
    async trackPresence(payload) {
      pendingPresence = { ...payload, seat };
      if (closed || !channels.state || !subscribed.state) return;
      try {
        await channels.state.track(pendingPresence);
      } catch {}
    },
    async close() {
      if (closed) return;
      closed = true;
      const list = [channels.input, channels.state].filter(Boolean);
      channels.input = null;
      channels.state = null;
      subscribed.input = false;
      subscribed.state = false;
      for (const channel of list) await disposeChannel(channel);
    },
  };
}
