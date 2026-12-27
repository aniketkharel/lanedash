import { ONLINE, RACE } from '../core/config.js';
import { ServerClock } from './clock.js';
import { friendlyNetError, NetError } from './errors.js';
import { GuestDuelController, HostDuelController } from './online-duel.js';
import { getSupabaseConfig } from './public-config.js';
import { createRoomService } from './room-service.js';
import { ensureAnonymousSession } from './supabase-bootstrap.js';
import { createSupabaseTransport } from './supabase-transport.js';

const NAME_KEY = 'lane-dash-online-name';
const DISTANCE_KEY = 'lane-dash-duel-distance';

function normalizeCode(value) {
  return String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, ONLINE.roomCodeLength);
}

export class OnlineUI {
  constructor({ game, menus, stage }) {
    this.game = game;
    this.menus = menus;
    this.stage = stage;
    this.online = false;
    this.onlinePromise = null;
    this.client = null;
    this.user = null;
    this.service = null;
    this.clock = null;
    this.controller = null;
    this.room = null;
    this.members = [];
    this.role = null;
    this.selfSeat = null;
    this.presenceBySeat = {};
    this.pollTimer = null;
    this.leaseTimer = null;
    this.startTimer = null;
    this.pollInFlight = false;
    this.busy = false;
    this.lobbyClosed = false;
    this.starting = false;
    this.pendingInviteCode = null;
    this.leaving = false;

    this.hostName = document.getElementById('hostName');
    this.joinName = document.getElementById('joinName');
    this.roomCode = document.getElementById('roomCode');
    this.hostCreateBtn = document.getElementById('hostCreateBtn');
    this.joinRoomBtn = document.getElementById('joinRoomBtn');
    this.hostStatus = document.getElementById('hostStatus');
    this.joinStatus = document.getElementById('joinStatus');
    this.lobbyScreen = document.getElementById('duelLobbyScreen');
    this.lobbyStatus = document.getElementById('duelLobbyStatus');
    this.lobbyBack = document.getElementById('duelLobbyBack');
    this.roomCodeEl = document.getElementById('duelRoomCode');
    this.copyCodeBtn = document.getElementById('duelCopyCode');
    this.shareBtn = document.getElementById('duelShareBtn');
    this.copyInviteBtn = document.getElementById('duelCopyInviteBtn');
    this.seatsEl = document.getElementById('duelSeats');
    this.readyBtn = document.getElementById('duelReadyBtn');
    this.offlineBtn = document.getElementById('duelOfflineBtn');
    this.leaveBtn = document.getElementById('duelLeaveBtn');
    this.distanceRow = document.getElementById('duelDistanceRow');
    this.distanceSelect = document.getElementById('duelDistanceSelect');
    this.distanceNote = document.getElementById('duelDistanceNote');
    this.duelDistance = this.loadDistance();
    if (this.distanceSelect) this.distanceSelect.value = String(this.duelDistance);

    const saved = this.getSavedName();
    if (saved) {
      this.hostName.value = saved;
      this.joinName.value = saved;
    }
    for (const input of [this.hostName, this.joinName]) {
      input.addEventListener('change', () => {
        const value = input.value.trim().slice(0, ONLINE.maxNameLength);
        if (value) this.saveName(value);
      });
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          if (input === this.hostName) this.createRoom();
          else this.joinRoom();
        }
      });
    }
    this.roomCode.addEventListener('input', () => {
      const normalized = normalizeCode(this.roomCode.value);
      if (this.roomCode.value !== normalized) this.roomCode.value = normalized;
    });
    this.roomCode.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        this.joinRoom();
      }
    });
    this.hostCreateBtn.addEventListener('click', () => this.createRoom());
    this.joinRoomBtn.addEventListener('click', () => this.joinRoom());
    this.readyBtn.addEventListener('click', () => this.toggleReady());
    this.copyCodeBtn.addEventListener('click', () => this.copyCode());
    this.copyInviteBtn.addEventListener('click', () => this.copyInvite());
    this.shareBtn.addEventListener('click', () => this.shareInvite());
    this.leaveBtn.addEventListener('click', () => this.leaveLobby({ to: 'multiplayer' }));
    this.lobbyBack.addEventListener('click', () => this.leaveLobby({ to: 'multiplayer' }));
    this.distanceSelect?.addEventListener('change', () => {
      const next = this.normalizeDistance(this.distanceSelect.value);
      this.duelDistance = next;
      this.saveDistance(next);
      this.distanceSelect.value = String(next);
      this.trackPresence();
      this.renderLobby();
    });
    this.offlineBtn.addEventListener('click', () => this.leaveLobby({ to: 'rivals' }));
    window.addEventListener('online', () => {
      if (this.menus.screen === 'host' || this.menus.screen === 'join') this.openEntry(this.menus.screen);
    });
    window.addEventListener('offline', () => {
      if (!this.online) return;
      if (this.game.online) this.game.hud.setOnlineStatus('YOU ARE OFFLINE', 'pink');
      if (this.room) this.setLobbyStatus('Connection lost. Trying to reconnect…', 'pink');
    });
  }

  getSavedName() {
    try {
      return localStorage.getItem(NAME_KEY) || '';
    } catch {
      return '';
    }
  }

  saveName(name) {
    try {
      localStorage.setItem(NAME_KEY, name);
    } catch {}
  }

  normalizeDistance(value) {
    const parsed = Math.round(Number(value));
    if (ONLINE.duelDistances.includes(parsed)) return parsed;
    return ONLINE.defaultDuelDistance;
  }

  loadDistance() {
    try {
      return this.normalizeDistance(localStorage.getItem(DISTANCE_KEY));
    } catch {
      return ONLINE.defaultDuelDistance;
    }
  }

  saveDistance(value) {
    try {
      localStorage.setItem(DISTANCE_KEY, String(this.normalizeDistance(value)));
    } catch {}
  }

  hostDistance() {
    const raw = Number(this.presenceBySeat[0]?.trackDistance);
    return Number.isFinite(raw) && raw >= ONLINE.minDuelDistance && raw <= ONLINE.maxDuelDistance ? Math.round(raw) : null;
  }

  trackPresence() {
    if (!this.controller || !this.room || !this.user) return Promise.resolve();
    const self = this.members.find((member) => member.userId === this.user.id);
    const payload = {
      seat: this.selfSeat,
      displayName: this.displayName,
      ready: Boolean(self?.ready),
    };
    if (this.role === 'host') payload.trackDistance = this.duelDistance;
    return Promise.resolve(this.controller.transport.trackPresence(payload)).catch(() => {});
  }

  currentName(screen) {
    const input = screen === 'host' ? this.hostName : this.joinName;
    const value = input.value.trim().replace(/\s+/g, ' ').slice(0, ONLINE.maxNameLength);
    if (!value) throw new NetError('invalid_name', 'Enter a racer name (1–24 characters).');
    return value;
  }

  setFormStatus(screen, text, tone = '') {
    const element = screen === 'host' ? this.hostStatus : this.joinStatus;
    element.textContent = text;
    element.dataset.tone = tone;
  }

  setLobbyStatus(text, tone = '') {
    this.lobbyStatus.textContent = text;
    this.lobbyStatus.dataset.tone = tone;
  }

  setButtonsEnabled(enabled) {
    this.hostCreateBtn.disabled = !enabled || this.busy;
    this.joinRoomBtn.disabled = !enabled || this.busy;
  }

  ensureOnline() {
    if (this.service && this.client && this.user) return Promise.resolve(this);
    if (this.onlinePromise) return this.onlinePromise;
    this.onlinePromise = (async () => {
      const config = await getSupabaseConfig();
      if (!config.configured) throw new NetError('online-unavailable');
      const session = await ensureAnonymousSession(config);
      this.client = session.client;
      this.user = session.user;
      this.service = createRoomService(this.client);
      this.clock = new ServerClock();
      try {
        await this.clock.sync(() => this.service.serverTime(), 3);
      } catch (error) {
        throw friendlyNetError(error);
      }
      this.online = true;
      return this;
    })().catch((error) => {
      this.onlinePromise = null;
      throw friendlyNetError(error);
    });
    return this.onlinePromise;
  }

  handleScreen(screen) {
    if (screen === 'host' || screen === 'join') this.openEntry(screen);
  }

  handleLeaveScreen(screen) {
    if (screen === 'host' || screen === 'join') {
      this.pendingInviteCode = null;
      this.clearInviteParam();
    }
  }

  async openEntry(screen) {
    const name = this.getSavedName();
    if (name) {
      if (this.hostName && !this.hostName.value) this.hostName.value = name;
      if (this.joinName && !this.joinName.value) this.joinName.value = name;
    }
    if (this.pendingInviteCode) {
      this.roomCode.value = this.pendingInviteCode;
      this.setFormStatus('join', `Invited to room ${this.pendingInviteCode}. Enter your racer name to join.`, 'gold');
    } else {
      this.setFormStatus(screen, screen === 'host' ? 'Creating a private room signs you in anonymously.' : 'Enter the four-character code shared by your friend.');
    }
    if (this.online) {
      this.setButtonsEnabled(true);
      return;
    }
    this.setButtonsEnabled(false);
    try {
      await this.ensureOnline();
      if (this.menus.screen === screen) this.setButtonsEnabled(true);
      if (this.pendingInviteCode && screen === 'join' && this.getSavedName()) await this.joinRoom();
    } catch (error) {
      const friendly = friendlyNetError(error);
      this.setFormStatus(screen, friendly.message, 'pink');
      this.setButtonsEnabled(false);
      if (screen === 'host') this.hostStatus.textContent = friendly.message;
    }
  }

  async initFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const code = normalizeCode(params.get('room'));
    if (code.length !== ONLINE.roomCodeLength) return false;
    this.pendingInviteCode = code;
    this.menus.history.length = 0;
    this.menus.show('join');
    this.roomCode.value = code;
    try {
      await this.ensureOnline();
      if (this.menus.screen !== 'join') return true;
      this.setButtonsEnabled(true);
      if (this.getSavedName()) {
        await this.joinRoom();
      } else {
        this.setFormStatus('join', `Invited to room ${code}. Enter your racer name to join.`, 'gold');
      }
    } catch (error) {
      this.setFormStatus('join', friendlyNetError(error).message, 'pink');
      this.setButtonsEnabled(false);
    }
    return true;
  }

  async createRoom() {
    if (this.busy) return;
    let name;
    try {
      name = this.currentName('host');
    } catch (error) {
      this.setFormStatus('host', friendlyNetError(error).message, 'pink');
      return;
    }
    this.busy = true;
    this.setButtonsEnabled(false);
    this.setFormStatus('host', 'Signing in and opening a private room…', 'gold');
    try {
      await this.ensureOnline();
      const payload = await this.service.createRoom(name);
      this.saveName(name);
      await this.enterLobby(payload);
      this.setFormStatus('host', 'Private room created.');
    } catch (error) {
      this.setFormStatus('host', friendlyNetError(error).message, 'pink');
      if (this.menus.screen === 'host') this.setButtonsEnabled(true);
    } finally {
      this.busy = false;
      if (this.menus.screen === 'host' && !this.room) this.setButtonsEnabled(this.online);
    }
  }

  async joinRoom() {
    if (this.busy) return;
    let name;
    let code;
    try {
      name = this.currentName('join');
      code = normalizeCode(this.roomCode.value);
      this.roomCode.value = code;
      if (code.length !== ONLINE.roomCodeLength) throw new NetError('invalid_code');
    } catch (error) {
      this.setFormStatus('join', friendlyNetError(error).message, 'pink');
      return;
    }
    this.busy = true;
    this.setButtonsEnabled(false);
    this.setFormStatus('join', 'Joining room…', 'gold');
    try {
      await this.ensureOnline();
      const payload = await this.service.joinRoom(code, name);
      this.saveName(name);
      await this.enterLobby(payload);
      this.setFormStatus('join', 'Joined room.');
    } catch (error) {
      this.setFormStatus('join', friendlyNetError(error).message, 'pink');
      if (this.menus.screen === 'join') this.setButtonsEnabled(this.online);
    } finally {
      this.busy = false;
      if (this.menus.screen === 'join' && !this.room) this.setButtonsEnabled(this.online);
    }
  }

  buildSeats(members) {
    const bySeat = new Map(members.map((member) => [Number(member.seat), member]));
    return [0, 1].map((seat) => {
      const member = bySeat.get(seat);
      return member
        ? { id: `racer_${seat}`, name: member.displayName, slot: seat, userId: member.userId }
        : { id: `racer_${seat}`, name: seat === 0 ? 'Host' : 'Waiting for friend…', slot: seat, userId: null };
    });
  }

  updateControllerSeats() {
    if (!this.controller) return;
    const seats = this.buildSeats(this.members);
    this.controller.seats = seats;
    this.seats = seats;
  }

  async enterLobby(payload) {
    this.room = payload.room;
    this.members = payload.members;
    this.lobbyClosed = false;
    this.starting = false;
    this.leaving = false;
    this.presenceBySeat = {};
    this.pendingInviteCode = null;
    const self = this.members.find((member) => member.userId === this.user.id);
    if (!self) throw new NetError('not_member');
    this.role = self.seat === 0 ? 'host' : 'guest';
    this.selfSeat = self.seat;
    this.displayName = self.displayName;
    this.seats = this.buildSeats(this.members);
    if (!this.clock) this.clock = new ServerClock();
    const transport = createSupabaseTransport(this.client, { userId: this.user.id, seat: this.selfSeat });
    const callbacks = this.controllerCallbacks();
    this.controller = this.role === 'host'
      ? new HostDuelController({
        room: this.room, self: { seat: self.seat, userId: this.user.id }, seats: this.seats,
        clock: this.clock, transport, service: this.service, callbacks,
      })
      : new GuestDuelController({
        room: this.room, self: { seat: self.seat, userId: this.user.id }, seats: this.seats,
        clock: this.clock, transport, service: this.service, callbacks,
      });
    this.showLobby();
    this.setLobbyStatus('Connecting private room…', 'gold');
    try {
      await this.controller.init();
      await this.trackPresence();
    } catch (error) {
      this.setLobbyStatus(friendlyNetError(error).message, 'pink');
      this.lobbyClosed = true;
      this.renderLobby();
      return;
    }
    this.setLobbyStatus(
      this.role === 'host'
        ? (this.members.length === 2 ? 'Friend connected — ready up to start.' : 'Waiting for a friend to join with the room code.')
        : 'Ready up when you are set. The host starts the countdown.',
      'teal',
    );
    this.startLobbyTimers();
    this.renderLobby();
  }

  showLobby() {
    this.menus.history.length = 0;
    this.menus.show('duel-lobby');
    this.hud = this.game.hud;
  }

  controllerCallbacks() {
    return {
      onPresence: (entries) => this.handlePresence(entries),
      onStatus: (status) => this.handleConnectionStatus(status),
      onToast: (message, tone) => {
        if (this.game.online === this.controller) this.game.hud.toast(message, tone);
        else this.setLobbyStatus(message, tone);
      },
      onHostRoundPrepared: ({ rematch } = {}) => {
        if (!this.controller || this.role !== 'host') return;
        this.game.startOnlineRound(this.controller, { rematch: Boolean(rematch) });
      },
      onGuestRoundPrepared: (view, meta, info) => {
        if (!this.controller || this.role !== 'guest') return;
        this.stopLobbyTimers();
        this.game.startOnlineRound(this.controller, { guest: true, rematch: Boolean(info?.rematch) });
      },
      onRoundEnd: (packet) => this.handleGuestRoundEnd(packet),
      onMatchEnd: () => {},
      onAbort: (result) => this.handleAbort(result),
    };
  }

  startLobbyTimers() {
    this.stopLobbyTimers();
    this.pollTimer = window.setInterval(() => this.refreshLobby(), ONLINE.readyPollMs);
    if (this.role === 'host') {
      this.leaseTimer = window.setInterval(() => this.renewLease(), ONLINE.hostLeaseRenewMs);
    }
  }

  stopLobbyTimers() {
    if (this.pollTimer) window.clearInterval(this.pollTimer);
    if (this.leaseTimer) window.clearInterval(this.leaseTimer);
    if (this.startTimer) window.clearTimeout(this.startTimer);
    this.pollTimer = null;
    this.leaseTimer = null;
    this.startTimer = null;
  }

  async renewLease() {
    if (!this.room || !this.service || this.role !== 'host') return;
    try {
      await this.service.renewLease(this.room.id);
    } catch {}
  }

  handlePresence(entries) {
    this.presenceBySeat = {};
    for (const entry of entries ?? []) {
      const seat = Number(entry.seat);
      if (!Number.isFinite(seat)) continue;
      this.presenceBySeat[seat] = { ...entry, online: true };
    }
    if (this.menus.screen === 'duel-lobby') {
      this.renderLobby();
      this.maybeStartHostMatch();
    }
  }

  async refreshLobby() {
    if (!this.room || !this.controller || this.leaving || this.game.online === this.controller) return;
    if (this.pollInFlight) return;
    this.pollInFlight = true;
    try {
      const payload = await this.service.getRoom(this.room.id);
      if (!this.room || this.room.id !== payload.room.id) return;
      this.room = payload.room;
      this.members = payload.members;
      this.updateControllerSeats();
      this.renderLobby();
      this.maybeStartHostMatch();
    } catch (error) {
      const friendly = friendlyNetError(error);
      if (['room_expired', 'not_member', 'room_not_found', 'room_in_progress'].includes(friendly.code)) {
        this.lobbyClosed = true;
        this.setLobbyStatus(friendly.code === 'room_expired' ? 'Room expired. Leave and create a new room.' : 'Room closed.', 'pink');
        this.renderLobby();
      } else {
        this.setLobbyStatus(friendly.message, 'pink');
      }
    } finally {
      this.pollInFlight = false;
    }
  }

  handleConnectionStatus(status) {
    const inMatch = this.game.online === this.controller;
    if (!inMatch) {
      if (!this.room || this.menus.screen !== 'duel-lobby') return;
      if (['reconnecting', 'channel-error', 'timed-out', 'disconnected'].includes(status)) {
        this.setLobbyStatus('Waking Realtime… retrying private room connection.', 'gold');
      } else if (status === 'connected') {
        this.refreshLobby();
      }
      return;
    }
    const map = {
      'opponent-reconnecting': ['OPPONENT RECONNECTING…', 'pink'],
      'host-paused': ['HOST PAUSED…', 'pink'],
      resuming: ['RESUMING…', 'gold'],
      reconnecting: ['RECONNECTING…', 'pink'],
      disconnected: ['RECONNECTING…', 'pink'],
      'channel-error': ['RECONNECTING…', 'pink'],
      'timed-out': ['RECONNECTING…', 'pink'],
      'rematch-requested': ['REMATCH REQUESTED', 'gold'],
      connected: ['', 'teal'],
    };
    const entry = map[status];
    if (entry) this.game.hud.setOnlineStatus(entry[0], entry[1]);
  }

  handleGuestRoundEnd(packet) {
    if (!this.controller || this.game.online !== this.controller) return;
    const localId = this.controller.localSeatId;
    const other = this.controller.seats.find((seat) => seat.id !== localId);
    const localWins = packet.winsBySeat?.[localId] ?? 0;
    const otherWins = packet.winsBySeat?.[other?.id] ?? 0;
    const localWon = packet.winnerId === localId;
    const roundNumber = (this.controller.roundIndex ?? 0) + 1;
    this.game.hud.toast(`ROUND ${roundNumber} · ${localWins}–${otherWins}`, localWon ? 'teal' : 'pink');
    this.game.hud.flashEdge(localWon ? 'teal' : 'pink');
  }

  handleAbort(result) {
    if (this.game.online === this.controller && this.game.state === 'playing') {
      this.game.finishRace(result);
    }
  }

  handleOnlineClosed() {
    this.stopLobbyTimers();
    this.controller = null;
    this.room = null;
    this.members = [];
    this.role = null;
    this.selfSeat = null;
    this.presenceBySeat = {};
    this.starting = false;
    this.lobbyClosed = false;
    this.pendingInviteCode = null;
    this.leaving = false;
    if (this.game.hud) {
      this.game.hud.setOnlineActive(false);
      this.game.hud.setOnlineStatus('');
    }
    this.clearInviteParam();
  }

  renderLobby() {
    if (!this.room) return;
    this.roomCodeEl.textContent = this.room.code;
    const selfMember = this.members.find((member) => member.userId === this.user?.id);
    const selfReady = Boolean(selfMember?.ready);
    this.readyBtn.textContent = selfReady ? 'Cancel ready' : 'Ready up';
    this.readyBtn.disabled = this.lobbyClosed || this.starting || !selfMember || !this.controller;
    this.readyBtn.setAttribute('aria-pressed', String(selfReady));
    this.readyBtn.classList.toggle('ready', selfReady);
    const hosting = this.role === 'host';
    if (this.distanceRow) this.distanceRow.hidden = !hosting;
    if (this.distanceSelect) {
      this.distanceSelect.disabled = !hosting || this.lobbyClosed || this.starting;
      this.distanceSelect.value = String(this.duelDistance);
    }
    if (this.distanceNote) {
      this.distanceNote.hidden = hosting;
      if (!hosting) {
        const distance = this.hostDistance();
        this.distanceNote.textContent = distance ? `ROUND DISTANCE · ${distance} m` : 'ROUND DISTANCE · SET BY HOST';
      }
    }
    this.copyCodeBtn.disabled = this.lobbyClosed;
    this.shareBtn.disabled = this.lobbyClosed;
    this.copyInviteBtn.disabled = this.lobbyClosed;
    this.seatsEl.replaceChildren();
    for (const seat of [0, 1]) {
      const member = this.members.find((item) => Number(item.seat) === seat);
      const row = document.createElement('div');
      row.className = 'duel-seat';
      const local = seat === this.selfSeat;
      const presence = seat === this.selfSeat ? { online: true } : this.presenceBySeat[seat];
      const online = !member ? false : local || Boolean(presence?.online);
      if (local) row.classList.add('local');
      if (!member) row.classList.add('empty');
      if (member?.ready && online) row.classList.add('ready');
      if (member && !online) row.classList.add('offline');
      const badge = document.createElement('span');
      badge.className = 'duel-seat-badge';
      badge.textContent = seat === 0 ? 'P1' : 'P2';
      const body = document.createElement('span');
      body.className = 'duel-seat-body';
      const name = document.createElement('strong');
      const detail = document.createElement('small');
      const state = document.createElement('span');
      state.className = 'duel-seat-state';
      if (member) {
        name.textContent = local ? `${member.displayName} (You)` : member.displayName;
        detail.textContent = `${seat === 0 ? 'Host' : 'Guest'} · ${online ? 'Connected' : 'Offline'}${member.ready ? ' · Ready' : ''}`;
        state.textContent = !online ? 'OFFLINE' : member.ready ? 'READY' : 'NOT READY';
      } else {
        name.textContent = 'Waiting for a friend…';
        detail.textContent = 'Share the room code or invite link';
        state.textContent = 'OPEN';
      }
      body.append(name, detail);
      row.append(badge, body, state);
      this.seatsEl.append(row);
    }
    if (!this.lobbyClosed && !this.starting) {
      const bothMembers = this.members.length === 2;
      const other = this.members.find((member) => Number(member.seat) !== this.selfSeat);
      const otherOnline = other ? Boolean(this.presenceBySeat[Number(other.seat)]?.online) : false;
      if (this.role === 'host') {
        if (!bothMembers) this.setLobbyStatus('Waiting for a friend to join with the room code.', 'teal');
        else if (!otherOnline) this.setLobbyStatus('Friend joined — waiting for their connection…', 'gold');
        else if (!selfReady || !other?.ready) this.setLobbyStatus('Friend connected — both players ready up to start.', 'teal');
      } else if (bothMembers) {
        this.setLobbyStatus(selfReady ? 'Ready — waiting for the host to start the countdown.' : 'Ready up when you are set. The host starts the countdown.', selfReady ? 'teal' : '');
      }
    }
  }

  async toggleReady() {
    if (this.busy || !this.room || this.lobbyClosed || !this.controller) return;
    const self = this.members.find((member) => member.userId === this.user.id);
    if (!self) return;
    this.busy = true;
    this.readyBtn.disabled = true;
    try {
      const payload = await this.service.setReady(this.room.id, !self.ready);
      this.room = payload.room;
      this.members = payload.members;
      const updatedSelf = this.members.find((member) => member.userId === this.user.id);
      this.updateControllerSeats();
      await this.trackPresence();
      this.renderLobby();
      this.maybeStartHostMatch();
    } catch (error) {
      this.setLobbyStatus(friendlyNetError(error).message, 'pink');
    } finally {
      this.busy = false;
      this.renderLobby();
    }
  }

  maybeStartHostMatch() {
    if (this.role !== 'host' || !this.controller || !this.room || this.lobbyClosed || this.starting) return;
    if (this.menus.screen !== 'duel-lobby') return;
    if (this.room.phase !== 'lobby') return;
    if (this.members.length !== 2) return;
    if (!this.members.every((member) => member.ready)) return;
    if (!this.presenceBySeat[1]?.online) return;
    this.starting = true;
    this.setLobbyStatus('Both players ready — starting synchronized countdown…', 'gold');
    this.renderLobby();
    this.startTimer = window.setTimeout(() => this.hostStartMatch(), 450);
  }

  hostStartMatch() {
    if (this.role !== 'host' || !this.controller || !this.room || this.lobbyClosed) {
      this.starting = false;
      return;
    }
    this.startTimer = null;
    this.stopLobbyTimers();
    this.controller.seats = this.buildSeats(this.members);
    const setup = this.controller.prepareMatch({ roundDistance: this.duelDistance });
    this.starting = false;
    this.game.startOnlineRound(this.controller, { initial: true, meta: setup.meta });
  }

  async copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      try {
        const area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.append(area);
        area.select();
        const ok = document.execCommand('copy');
        area.remove();
        return ok;
      } catch {
        return false;
      }
    }
  }

  inviteUrl() {
    const url = new URL(window.location.href);
    url.search = '';
    url.searchParams.set('room', this.room?.code ?? '');
    url.hash = '';
    return url.toString();
  }

  async copyCode() {
    if (!this.room) return;
    const ok = await this.copyText(this.room.code);
    this.setLobbyStatus(ok ? `Room code ${this.room.code} copied.` : `Room code: ${this.room.code}`, ok ? 'teal' : 'gold');
  }

  async copyInvite() {
    if (!this.room) return;
    const ok = await this.copyText(this.inviteUrl());
    this.setLobbyStatus(ok ? 'Invite link copied.' : `Share code ${this.room.code}`, ok ? 'teal' : 'gold');
  }

  async shareInvite() {
    if (!this.room) return;
    const url = this.inviteUrl();
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Lane Dash Duel', text: `Join my private Duel room ${this.room.code}`, url });
        return;
      } catch {}
    }
    const ok = await this.copyText(url);
    this.setLobbyStatus(ok ? 'Invite link copied.' : `Share code ${this.room.code}`, ok ? 'teal' : 'gold');
  }

  clearInviteParam() {
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('room')) {
        url.searchParams.delete('room');
        window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
      }
    } catch {}
  }

  async leaveLobby({ to = 'multiplayer', clearUrl = true } = {}) {
    if (this.leaving) return;
    this.leaving = true;
    this.stopLobbyTimers();
    const controller = this.controller;
    this.controller = null;
    this.room = null;
    this.members = [];
    this.role = null;
    this.selfSeat = null;
    this.presenceBySeat = {};
    this.starting = false;
    this.lobbyClosed = false;
    this.pendingInviteCode = null;
    if (controller) {
      try {
        await controller.leave('left');
      } catch {}
    }
    if (this.game.online === controller) this.game.leaveOnline({ fromUi: true, keepUrl: true });
    if (clearUrl) this.clearInviteParam();
    this.leaving = false;
    if (to === 'multiplayer') {
      this.menus.history = ['title'];
      this.menus.show('multiplayer');
    } else if (to === 'rivals') {
      this.menus.raceFormat = 'duel';
      this.menus.syncRaceSetup();
      this.menus.history = ['title', 'multiplayer'];
      this.menus.show('rivals');
    } else if (to === 'title') {
      this.menus.home();
    }
  }

  async leaveAll() {
    this.stopLobbyTimers();
    const controller = this.controller;
    this.controller = null;
    if (controller && !controller.closed) {
      try {
        await controller.leave('left');
      } catch {}
    }
    this.room = null;
    this.members = [];
    this.presenceBySeat = {};
  }

  handleBack() {
    if (this.menus.screen !== 'duel-lobby') return false;
    this.leaveLobby({ to: 'multiplayer' });
    return true;
  }
}
