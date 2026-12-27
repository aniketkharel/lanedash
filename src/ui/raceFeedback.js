import { RACE, WORLD } from '../core/config.js';

export function playRaceEvents(events, player, { hud, sfx, scene, haptics, race = null }) {
  const resolve = (reference, id) => reference ?? (id && race?.racerById?.get(id)) ?? (id === player.id ? player : null);
  for (const event of events) {
    const racer = resolve(event.racer, event.racerId);
    const source = resolve(event.source, event.sourceId);
    const target = resolve(event.target, event.targetId);
    const own = racer === player || event.racerId === player.id;
    switch (event.type) {
      case 'go':
        sfx.start();
        hud.toast('GO!', 'teal');
        hud.burst('boost');
        hud.flashEdge('teal');
        break;
      case 'fire': {
        if (!racer) break;
        const gap = player.distance - racer.distance;
        const incoming = gap > 0 && gap < RACE.targetRange + 16 && Math.abs(racer.steering.x - player.steering.x) < WORLD.carCollisionHalfWidth + RACE.shotHalfWidth + 0.4;
        if (own || incoming || Math.abs(gap) < 16) sfx.shoot(own ? 1 : 0.5);
        if (incoming && !own && gap > RACE.rivalRearVisible) {
          hud.toast('INCOMING!', 'pink');
          hud.flashEdge('pink');
          haptics?.pulse('hit');
        }
        break;
      }
      case 'empty':
        if (own) {
          sfx.emptyClick();
          hud.pulseFire();
        }
        break;
      case 'boost':
        if (own) {
          sfx.boostStart();
          scene.addShake(0.2);
          hud.toast('ACTIVE', 'gold', 'nitro');
          hud.burst('boost');
          hud.flashEdge('gold');
        }
        break;
      case 'boost-ready':
        if (own) sfx.boostReady();
        break;
      case 'pickup':
        if (!own) break;
        if (event.pickupType === 'coin') {
          sfx.coin();
          hud.burst(event.tierUp ? 'tier' : 'coin');
          if (typeof hud.coinPop === 'function' && event.points) hud.coinPop(event.points);
          haptics?.pulse('coin');
          if (event.tierUp) {
            hud.toast(`x${event.tierUp} MULTIPLIER`, 'pink');
            hud.flashEdge('pink');
            sfx.multiplierUp();
          }
        } else if (event.pickupType === 'nitro') {
          sfx.nitro();
          hud.burst('nitro');
          hud.flashEdge('teal');
          hud.toast(`+${event.added}`, 'teal', 'nitro');
        } else {
          sfx.ammo();
          hud.burst('ammo');
          hud.toast(`+${event.added}`, 'gold', 'ammo');
        }
        break;
      case 'barrier':
        if (own && event.cause === 'shot' && !event.points) {
          sfx.smash();
          scene.addShake(0.22);
          hud.burst('smash');
          hud.flashEdge('gold');
          hud.toast('BLOCK SMASHED', 'gold');
        }
        break;
      case 'smash':
        if (own) {
          sfx.smash();
          scene.addShake(0.22);
          hud.burst('smash');
          hud.flashEdge('gold');
          hud.toast(`SMASH +${event.points ?? 0}`, 'gold');
        }
        break;
      case 'damage':
        if (own) {
          hud.flashHit();
          hud.burst('hit');
          haptics?.pulse(player.health > 0 ? 'hit' : 'crash');
          scene.addShake(0.45);
          if (player.health > 0) sfx.smash();
          else sfx.crash();
          hud.toast(player.health > 0 ? 'ARMOR -1' : 'WIPEOUT', 'pink');
        } else if (source === player) {
          sfx.closeCall();
          hud.burst('close');
          hud.flashEdge('teal');
          hud.toast(`HIT ${(racer?.name || 'RIVAL').toUpperCase()}`, 'gold');
        }
        break;
      case 'wipeout':
        if (own) {
          hud.flashHit();
          hud.flashEdge('pink');
          hud.toast('WIPEOUT · RESPAWNING', 'pink');
          sfx.crash();
          haptics?.pulse('crash');
        } else if (source === player && racer && racer !== player) {
          hud.toast(`WIPEOUT ${(racer?.name || 'RIVAL').toUpperCase()}`, 'gold');
          hud.flashEdge('pink');
        }
        break;
      case 'respawn':
        if (own) {
          sfx.boostReady();
          hud.burst('boost');
          hud.flashEdge('teal');
          hud.toast('BACK IN THE RACE', 'teal');
        }
        break;
      case 'knockout':
        if (own) {
          hud.flashHit();
          hud.flashEdge('pink');
          hud.toast('KNOCKED OUT', 'pink');
          sfx.crash();
          haptics?.pulse('crash');
        } else if (racer) {
          hud.flashEdge('pink');
          hud.toast(`${(racer?.name || 'RIVAL').toUpperCase()} CUT`, 'pink');
          sfx.streakLost();
        }
        break;
      case 'deflected':
        if (own) hud.toast('PROTECTED', 'teal');
        break;
      case 'bounty':
        if (own) {
          sfx.ammo();
          hud.burst('ammo');
          const parts = [];
          if (event.addedAmmo > 0) parts.push(`+${event.addedAmmo} AMMO`);
          if (event.addedNitro > 0) parts.push(`+${event.addedNitro} NITRO`);
          hud.toast(parts.length ? `BOUNTY ${parts.join(' · ')}` : 'BOUNTY', 'gold', event.addedNitro > 0 ? 'nitro' : 'ammo');
        }
        break;
      case 'comeback':
        if (own) {
          if (event.item === 'nitro') {
            sfx.nitro();
            hud.burst('nitro');
            hud.toast(`COMEBACK +${event.added}`, 'teal', 'nitro');
          } else {
            sfx.ammo();
            hud.burst('ammo');
            hud.toast(`COMEBACK +${event.added}`, 'teal', 'ammo');
          }
          hud.flashEdge('teal');
        }
        break;
      case 'eliminated':
        if (source === player && racer) {
          sfx.bestFell();
          hud.burst('tier');
          hud.flashEdge('pink');
          hud.toast(`KNOCKOUT ${(racer?.name || 'RIVAL').toUpperCase()}`, 'pink');
        }
        break;
      case 'sabotage-warning':
        if (target === player) {
          hud.toast('LANE HAZARD INCOMING', 'pink');
          sfx.streakLost();
          haptics?.pulse('hit');
        } else if (source === player && target) {
          sfx.shoot(0.6);
          hud.toast(`SABOTAGE · ${(target?.name || 'RIVAL').toUpperCase()}`, 'gold');
        }
        break;
      case 'sabotage':
        if (target === player) {
          hud.flashEdge('pink');
          hud.toast('SABOTAGE LIVE', 'pink');
          sfx.emptyClick();
        } else if (source === player) {
          hud.burst('smash');
          hud.flashEdge('gold');
        }
        break;
      case 'sabotage-dodged':
        if (target === player) {
          sfx.closeCall();
          haptics?.pulse('closeCall');
          hud.burst('close');
          hud.toast('HAZARD DODGED', 'teal');
        } else if (source === player && target) {
          hud.toast(`${(target?.name || 'RIVAL').toUpperCase()} DODGED`, 'teal');
        }
        break;
      case 'sabotage-hit':
        if (target === player) {
          hud.flashHit();
          hud.flashEdge('pink');
          hud.toast('SABOTAGE HIT', 'pink');
          scene.addShake(0.35);
        } else if (source === player && target) {
          sfx.closeCall();
          hud.burst('smash');
          hud.flashEdge('gold');
          hud.toast(`SABOTAGE HIT ${(target?.name || 'RIVAL').toUpperCase()}`, 'gold');
        }
        break;
      case 'sabotage-cleared':
        if (racer === player) {
          sfx.smash();
          hud.burst('smash');
          hud.flashEdge('gold');
          hud.toast('HAZARD CLEARED', 'gold');
        } else if (source === player && target) {
          hud.toast(`${(target?.name || 'RIVAL').toUpperCase()} CLEARED`, 'teal');
        }
        break;
      case 'trail-complete':
        if (own) {
          sfx.shieldUp();
          hud.burst('tier');
          hud.flashEdge('teal');
          hud.toast(event.shielded ? 'PERFECT TRAIL · SHIELD' : 'PERFECT TRAIL', 'teal');
        }
        break;
      case 'combo':
        if (racer === player) {
          sfx.closeCall();
          hud.burst('close');
          hud.flashEdge('gold');
          const text = event.shieldDrained ? 'SHIELD DRAINED!' : event.pointsDrained > 0 ? `COMBO STEAL -${event.pointsDrained}` : 'COMBO BLOCKED';
          hud.toast(text, 'gold');
        } else if (target === player) {
          sfx.streakLost();
          hud.flashEdge('pink');
          haptics?.pulse('hit');
          const text = event.shieldDrained ? 'SHIELD DRAINED!' : event.pointsDrained > 0 ? `SCORE STOLEN -${event.pointsDrained}` : 'COMBO BLOCKED';
          hud.toast(text, 'pink');
        }
        break;
      case 'fever':
        if (own) {
          sfx.setPiece();
          hud.burst('boost');
          hud.flashEdge('gold');
          hud.toast('GOLDEN FEVER · FREE AMMO', 'gold');
        }
        break;
      case 'fever-end':
        if (own) hud.toast('FEVER OVER', 'teal');
        break;
      case 'draft-charge':
        if (own) {
          sfx.nitro();
          hud.burst('nitro');
          hud.toast('DRAFT +1 NITRO', 'teal', 'nitro');
        }
        break;
      case 'slingshot':
        if (own) {
          sfx.boostStart();
          hud.burst('boost');
          hud.flashEdge('gold');
          hud.toast('SLINGSHOT', 'gold');
          scene.addShake(0.14);
        }
        break;
      case 'close-call':
        if (own) {
          sfx.closeCall();
          hud.burst('close');
          if (event.points) hud.scorePop(`+${event.points}`, 'teal');
          scene.addShake(0.06);
        }
        break;
      case 'shield-save':
        if (own) {
          sfx.shieldBreak();
          hud.burst('close');
          hud.toast('SHIELD SAVED', 'teal');
        }
        break;
    }
  }
}
