export class NetError extends Error {
  constructor(code, message) {
    super(message || ROOM_ERROR_MESSAGES[code] || code);
    this.name = 'NetError';
    this.code = code;
  }
}

const ROOM_ERROR_MESSAGES = {
  'online-unavailable': 'Online play is not configured on this build. Offline AI Duel is still available.',
  'offline': 'You are offline. Reconnect to create or join a room.',
  'not_authenticated': 'Could not start a guest session. Please try again.',
  'invalid_name': 'Enter a racer name (1–24 characters).',
  'invalid_code': 'Room codes are four letters or numbers.',
  'room_not_found': 'Room not found. Check the code and try again.',
  'room_full': 'That room already has two players.',
  'room_in_progress': 'That match has already started.',
  'room_expired': 'That room has expired.',
  'room_limit': 'The beta room limit is busy. Try again shortly.',
  'not_member': 'You are not a member of that room.',
  'not_host': 'Only the host can do that.',
  'network': 'Could not reach the online service. Check your connection and try again.',
};

export function mapSupabaseError(error) {
  const message = String(error?.message || error?.error_description || error || '');
  for (const code of Object.keys(ROOM_ERROR_MESSAGES)) {
    if (message.includes(code)) return new NetError(code, ROOM_ERROR_MESSAGES[code]);
  }
  if (/Failed to fetch|network|NetworkError|Load failed|WebSocket|offline/i.test(message)) return new NetError('network', ROOM_ERROR_MESSAGES.network);
  return new NetError('network', message || ROOM_ERROR_MESSAGES.network);
}

export function friendlyNetError(error) {
  if (error instanceof NetError) return error;
  const code = error?.code;
  if (code && ROOM_ERROR_MESSAGES[code]) return new NetError(code, ROOM_ERROR_MESSAGES[code]);
  return mapSupabaseError(error);
}
