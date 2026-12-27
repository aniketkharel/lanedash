import { mapSupabaseError, NetError } from './errors.js';

export function normalizeRoomPayload(payload) {
  const source = payload?.room ?? payload;
  if (!source?.id) throw new NetError('room_not_found', 'Room response was empty.');
  const room = {
    id: source.id,
    code: source.code,
    hostId: source.host_id,
    phase: source.phase,
    matchId: source.match_id,
    roundIndex: source.round_index,
    seed: Number(source.seed),
    startAt: source.start_at,
    expiresAt: source.expires_at,
    hostLeaseUntil: source.host_lease_until,
    hostHeartbeatAt: source.host_heartbeat_at,
    finalResult: source.final_result,
    createdAt: source.created_at,
    updatedAt: source.updated_at,
  };
  const members = (payload?.members ?? []).map((member) => ({
    roomId: member.room_id ?? room.id,
    userId: member.user_id,
    seat: Number(member.seat),
    displayName: member.display_name,
    ready: Boolean(member.ready),
    joinedAt: member.joined_at,
  })).sort((a, b) => a.seat - b.seat);
  return { room, members };
}

export function createRoomService(client) {
  async function rpc(name, args) {
    let result;
    try {
      result = await client.rpc(name, args);
    } catch (error) {
      throw mapSupabaseError(error);
    }
    if (result?.error) throw mapSupabaseError(result.error);
    return result?.data;
  }

  return {
    async serverTime() {
      const value = await rpc('duel_server_time', {});
      const raw = typeof value === 'number' ? value : value?.now ?? value?.server_time ?? value;
      const parsed = typeof raw === 'number' ? raw : Date.parse(raw);
      if (!Number.isFinite(parsed)) throw new NetError('network', 'Could not read the server clock.');
      return parsed;
    },
    async createRoom(displayName) {
      return normalizeRoomPayload(await rpc('duel_create_room', { p_name: displayName }));
    },
    async joinRoom(code, displayName) {
      return normalizeRoomPayload(await rpc('duel_join_room', { p_code: code, p_name: displayName }));
    },
    async getRoom(roomId) {
      return normalizeRoomPayload(await rpc('duel_get_room', { p_room_id: roomId }));
    },
    async setReady(roomId, ready) {
      return normalizeRoomPayload(await rpc('duel_set_ready', { p_room_id: roomId, p_ready: Boolean(ready) }));
    },
    async renewLease(roomId) {
      return rpc('duel_renew_lease', { p_room_id: roomId });
    },
    async updateRoom(roomId, patch = {}) {
      return rpc('duel_update_room', {
        p_room_id: roomId,
        p_phase: patch.phase ?? null,
        p_round_index: patch.roundIndex ?? patch.round_index ?? null,
        p_seed: patch.seed ?? null,
        p_start_at: patch.startAt ?? patch.start_at ?? null,
        p_match_id: patch.matchId ?? patch.match_id ?? null,
        p_final_result: patch.finalResult ?? patch.final_result ?? null,
        p_clear_result: Boolean(
          patch.clearResult || patch.clear_result
          || (Object.hasOwn(patch, 'finalResult') && patch.finalResult === null)
          || (Object.hasOwn(patch, 'final_result') && patch.final_result === null),
        ),
        p_host_heartbeat: Boolean(patch.hostHeartbeat ?? false),
      });
    },
    async leaveRoom(roomId) {
      return rpc('duel_leave_room', { p_room_id: roomId });
    },
  };
}
