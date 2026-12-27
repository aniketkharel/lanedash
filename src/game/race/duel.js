import { RACE, RACE_BOTS } from '../../core/config.js';
import { RaceSession } from './session.js';

export class DuelSeries {
  constructor({
    difficulty = RACE.defaultDifficulty,
    seed = Math.floor(Math.random() * 0x100000000),
    contract = 'standard',
    winsNeeded = RACE.duelWinsNeeded,
    roundDistance = RACE.duelDistance,
    seats = null,
    localSeatId = null,
  } = {}) {
    this.difficulty = difficulty;
    this.seed = seed >>> 0;
    this.contract = contract;
    this.winsNeeded = winsNeeded;
    this.roundDistance = roundDistance;
    this.humanOnly = Array.isArray(seats) && seats.length === 2;
    this.seats = this.humanOnly
      ? seats.map((seat, index) => ({ id: seat.id, name: seat.name || `Racer ${index + 1}`, slot: index }))
      : [
        { id: 'player', name: 'You', slot: 0 },
        { id: 'bot_1', name: RACE_BOTS[0].name, slot: 1 },
      ];
    this.seatIds = this.seats.map((seat) => seat.id);
    this.localSeatId = localSeatId && this.seatIds.includes(localSeatId) ? localSeatId : this.seatIds[0];
    this.botName = this.seats[1].name;
    this.rounds = [];
    this.currentSeed = this.seed;
  }

  otherSeatId(seatId = this.localSeatId) {
    return this.seatIds.find((id) => id !== seatId) ?? null;
  }

  winsBySeat() {
    const wins = {};
    for (const id of this.seatIds) wins[id] = 0;
    for (const round of this.rounds) {
      if (Object.hasOwn(wins, round.winnerId)) wins[round.winnerId] += 1;
    }
    return wins;
  }

  get wins() {
    const wins = this.winsBySeat();
    return { player: wins[this.localSeatId] ?? 0, bot: wins[this.otherSeatId()] ?? 0 };
  }

  get complete() {
    const wins = this.winsBySeat();
    return this.seatIds.some((id) => (wins[id] ?? 0) >= this.winsNeeded);
  }

  lanePair(index) {
    return index % 2 === 0 ? [0, 2] : [2, 0];
  }

  roundSeed(index) {
    return (this.seed + Math.imul(index, 0x9e3779b1)) >>> 0;
  }

  createRound() {
    const index = this.rounds.length;
    this.currentSeed = this.roundSeed(index);
    if (this.humanOnly) {
      return new RaceSession({
        bots: 0,
        difficulty: 'normal',
        seed: this.currentSeed,
        contract: 'standard',
        distance: this.roundDistance,
        mode: 'duel',
        humanSeats: this.seats.map((seat) => ({ id: seat.id, name: seat.name })),
        localSeatId: this.localSeatId,
        startingLanes: this.lanePair(index),
      });
    }
    return new RaceSession({
      bots: 1,
      difficulty: this.difficulty,
      seed: this.currentSeed,
      contract: this.contract,
      distance: this.roundDistance,
      mode: 'duel',
    });
  }

  recordRound(result) {
    const winnerId = result.winnerId ?? (result.reason !== 'eliminated' && result.position === 1 ? this.localSeatId : this.otherSeatId());
    this.rounds.push({
      winner: winnerId === this.localSeatId ? 'player' : 'bot',
      winnerId,
      result,
      seed: this.currentSeed,
    });
    const wins = this.winsBySeat();
    const localWon = winnerId === this.localSeatId;
    return {
      roundWinner: localWon ? 'player' : 'bot',
      winnerId,
      round: this.rounds.length,
      winsPlayer: wins[this.localSeatId] ?? 0,
      winsBot: wins[this.otherSeatId()] ?? 0,
      winsBySeat: wins,
      complete: this.complete,
      seed: this.currentSeed,
    };
  }

  buildResult(localSeatId = this.localSeatId) {
    const localId = this.seatIds.includes(localSeatId) ? localSeatId : this.localSeatId;
    const otherId = this.otherSeatId(localId);
    const wins = this.winsBySeat();
    const localWins = wins[localId] ?? 0;
    const opponentWins = wins[otherId] ?? 0;
    const localWon = localWins > opponentWins;
    const localSeat = this.seats.find((seat) => seat.id === localId);
    const otherSeat = this.seats.find((seat) => seat.id === otherId);
    const results = this.rounds.map((round) => round.result);
    const last = results[results.length - 1] ?? {};
    const statFor = (seatId) => {
      const stats = results.map((result) => result.roundRacers?.find((racer) => racer.id === seatId) ?? result.standings?.find((racer) => racer.id === seatId)).filter(Boolean);
      return {
        distance: stats.reduce((total, stat) => total + (stat.distance ?? 0), 0),
        hits: stats.reduce((total, stat) => total + (stat.hits ?? 0), 0),
        knockouts: stats.reduce((total, stat) => total + (stat.knockouts ?? 0), 0),
        coins: stats.reduce((total, stat) => total + (stat.coins ?? 0), 0),
        health: stats.length ? stats[stats.length - 1].health ?? RACE.health : RACE.health,
        maxHealth: stats.length ? stats[stats.length - 1].maxHealth ?? RACE.health : RACE.health,
      };
    };
    const localStats = this.humanOnly ? statFor(localId) : null;
    const totalTime = results.reduce((total, result) => total + (result.time ?? 0), 0);
    const distance = localStats ? localStats.distance : results.reduce((total, result) => total + (result.distance ?? 0), 0);
    const hits = localStats ? localStats.hits : results.reduce((total, result) => total + (result.hits ?? 0), 0);
    const knockouts = localStats ? localStats.knockouts : results.reduce((total, result) => total + (result.knockouts ?? 0), 0);
    const coins = localStats ? localStats.coins : results.reduce((total, result) => total + (result.coins ?? 0), 0);
    const localRow = {
      id: localId, name: localSeat?.name ?? 'You', isPlayer: true, seat: localSeat?.slot ?? 0,
      status: localWon ? 'finished' : 'eliminated', distance: localWins, time: null, wins: localWins,
    };
    const otherRow = {
      id: otherId, name: otherSeat?.name ?? 'Rival', isPlayer: false, seat: otherSeat?.slot ?? 1,
      status: localWon ? 'eliminated' : 'finished', distance: opponentWins, time: null, wins: opponentWins,
    };
    return {
      mode: 'duel',
      format: 'duel',
      timed: false,
      online: this.humanOnly || results.some((result) => result.online),
      reason: localWon ? 'finish' : 'eliminated',
      position: localWon ? 1 : 2,
      total: 2,
      time: totalTime,
      distance,
      health: localStats?.health ?? last.health ?? RACE.health,
      maxHealth: localStats?.maxHealth ?? last.maxHealth ?? RACE.health,
      hits,
      knockouts,
      coins,
      duelWins: { player: localWins, bot: opponentWins },
      winsBySeat: wins,
      winnerId: localWon ? localId : otherId,
      winnerSeat: localWon ? localSeat?.slot ?? 0 : otherSeat?.slot ?? 1,
      rounds: this.rounds.length,
      roundDistance: this.roundDistance,
      seed: this.seed,
      standings: localWon ? [localRow, otherRow] : [otherRow, localRow],
    };
  }

  buildSummary() {
    const wins = this.winsBySeat();
    const winnerId = this.seatIds.find((id) => (wins[id] ?? 0) >= this.winsNeeded) ?? null;
    const last = this.rounds[this.rounds.length - 1]?.result ?? null;
    return {
      seats: this.seats,
      winsBySeat: wins,
      winsNeeded: this.winsNeeded,
      winnerId,
      rounds: this.rounds.length,
      roundDistance: this.roundDistance,
      seed: this.seed,
      totalTime: this.rounds.reduce((total, round) => total + (round.result.time ?? 0), 0),
      roundResults: this.rounds.map((round) => ({
        winnerId: round.winnerId, seed: round.seed, time: round.result.time ?? 0,
        roundRacers: round.result.roundRacers ?? round.result.standings?.map((racer) => ({
          id: racer.id, name: racer.name, seat: racer.seat ?? 0, status: racer.status,
          distance: racer.distance ?? 0, time: racer.time ?? null, health: racer.health ?? RACE.health,
          maxHealth: racer.maxHealth ?? RACE.health, hits: racer.hits ?? 0,
          knockouts: racer.knockouts ?? 0, coins: racer.coins ?? 0,
        })),
      })),
      lastReason: last?.reason ?? 'finish',
    };
  }
}

export function buildOnlineMatchResult(summary, localSeatId) {
  const seats = summary.seats ?? [];
  const localSeat = seats.find((seat) => seat.id === localSeatId) ?? seats[0];
  const otherSeat = seats.find((seat) => seat.id !== localSeat.id) ?? seats[1];
  const wins = summary.winsBySeat ?? {};
  const localWins = wins[localSeat.id] ?? 0;
  const opponentWins = wins[otherSeat.id] ?? 0;
  const localWon = localWins > opponentWins;
  const results = summary.roundResults ?? [];
  const statFor = (seatId) => {
    const stats = results.map((round) => round.roundRacers?.find((racer) => racer.id === seatId)).filter(Boolean);
    return {
      distance: stats.reduce((total, stat) => total + (stat.distance ?? 0), 0),
      hits: stats.reduce((total, stat) => total + (stat.hits ?? 0), 0),
      knockouts: stats.reduce((total, stat) => total + (stat.knockouts ?? 0), 0),
      coins: stats.reduce((total, stat) => total + (stat.coins ?? 0), 0),
      health: stats.length ? stats[stats.length - 1].health ?? RACE.health : RACE.health,
      maxHealth: stats.length ? stats[stats.length - 1].maxHealth ?? RACE.health : RACE.health,
    };
  };
  const localStats = statFor(localSeat.id);
  const localRow = {
    id: localSeat.id, name: localSeat.name, isPlayer: true, seat: localSeat.slot ?? 0,
    status: localWon ? 'finished' : 'eliminated', distance: localWins, time: null, wins: localWins,
  };
  const otherRow = {
    id: otherSeat.id, name: otherSeat.name, isPlayer: false, seat: otherSeat.slot ?? 1,
    status: localWon ? 'eliminated' : 'finished', distance: opponentWins, time: null, wins: opponentWins,
  };
  return {
    mode: 'duel',
    format: 'duel',
    timed: false,
    online: true,
    reason: localWon ? 'finish' : 'eliminated',
    position: localWon ? 1 : 2,
    total: 2,
    time: summary.totalTime ?? results.reduce((total, round) => total + (round.time ?? 0), 0),
    distance: localStats.distance,
    health: localStats.health,
    maxHealth: localStats.maxHealth,
    hits: localStats.hits,
    knockouts: localStats.knockouts,
    coins: localStats.coins,
    duelWins: { player: localWins, bot: opponentWins },
    winsBySeat: wins,
    winnerId: summary.winnerId,
    rounds: summary.rounds ?? results.length,
    roundDistance: summary.roundDistance ?? RACE.duelDistance,
    seed: summary.seed,
    standings: localWon ? [localRow, otherRow] : [otherRow, localRow],
  };
}
