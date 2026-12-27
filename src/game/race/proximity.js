export function nearestRivals(racers, player, range, limit, out = []) {
  out.length = 0;
  for (const racer of racers) {
    if (racer === player || racer.status !== 'racing') continue;
    const gap = racer.distance - player.distance;
    const abs = Math.abs(gap);
    if (abs > range) continue;
    let index = out.length;
    while (index > 0) {
      const previous = out[index - 1];
      const previousAbs = Math.abs(previous.distance - player.distance);
      if (previousAbs < abs || (previousAbs === abs && previous.slot <= racer.slot)) break;
      index -= 1;
    }
    if (index >= limit) continue;
    out.splice(index, 0, racer);
    if (out.length > limit) out.length = limit;
  }
  return out;
}
