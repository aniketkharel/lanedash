const BURSTS = {
  coin: { count: 5, colors: ['#ffd35c', '#fff1b8', '#ffb84d'], spread: 60, size: 5 },
  tier: { count: 14, colors: ['#ff7fb2', '#ffd35c', '#7ff7e7'], spread: 130, size: 7 },
  close: { count: 9, colors: ['#3ef2d6', '#c7fff8'], spread: 105, size: 6 },
  nitro: { count: 9, colors: ['#28bbff', '#8de5ff', '#e4faff'], spread: 95, size: 6 },
  ammo: { count: 7, colors: ['#64ed8b', '#c7ffd6'], spread: 75, size: 5 },
  boost: { count: 16, colors: ['#ffd35c', '#fff2b8', '#3ef2d6'], spread: 150, size: 7 },
  smash: { count: 12, colors: ['#ff8a5c', '#ffd35c', '#ff5661'], spread: 125, size: 7 },
  hit: { count: 10, colors: ['#ff5661', '#ffb0a8'], spread: 110, size: 7 },
};

// Short-lived presentation events are bounded and never enter the simulation.
export class HudEffects {
  constructor(store) {
    this.store = store;
    this.sequence = 0;
    this.timers = new Set();
    this.popTimers = new Map();
    this.toastQueue = [];
    this.toastTimer = null;
    this.coachTimer = null;
    this.coin = null;
  }

  later(callback, ms) {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      callback();
    }, ms);
    this.timers.add(timer);
    return timer;
  }

  cancel(timer) {
    clearTimeout(timer);
    this.timers.delete(timer);
  }

  trigger(name) {
    this.store.patch({ [name]: ++this.sequence });
  }

  flashEdge(tone) {
    this.store.patch({ edge: { id: ++this.sequence, tone } });
  }

  scorePop(text, tone, previous = null) {
    const pop = {
      id: ++this.sequence, text, tone,
      x: previous?.x ?? Math.round(45 + Math.random() * 10),
      y: previous?.y ?? Math.round(60 + Math.random() * 8),
    };
    const current = this.store.value.pops;
    const pops = current.filter(item => item.id !== previous?.id).slice(-4);
    for (const item of current) {
      if (pops.some(kept => kept.id === item.id)) continue;
      this.cancel(this.popTimers.get(item.id));
      this.popTimers.delete(item.id);
    }
    this.store.patch({ pops: [...pops, pop] });
    this.popTimers.set(pop.id, this.later(() => {
      this.popTimers.delete(pop.id);
      this.store.patch({ pops: this.store.value.pops.filter(item => item.id !== pop.id) });
    }, 740));
    return pop;
  }

  coinPop(points) {
    const now = performance.now();
    const previous = this.coin;
    const combine = previous && now - previous.at < 460
      && this.store.value.pops.some(pop => pop.id === previous.pop.id);
    const sum = combine ? previous.sum + points : points;
    const pop = this.scorePop(`+${sum}`, 'gold', combine ? previous.pop : null);
    this.coin = { at: now, sum, pop };
  }

  burst(kind) {
    const current = this.store.value.sparks;
    if (current.length >= 70) return;
    const preset = BURSTS[kind] || BURSTS.coin;
    const sparks = [];
    const count = Math.min(preset.count, 70 - current.length);
    const group = ++this.sequence;
    for (let i = 0; i < count; i += 1) {
      const angle = Math.PI * 2 * i / preset.count + Math.random() * 0.7;
      const distance = preset.spread * (0.45 + Math.random() * 0.65);
      sparks.push({
        id: ++this.sequence, group,
        dx: Math.cos(angle) * distance, dy: Math.sin(angle) * distance * 0.72,
        size: (preset.size * (0.65 + Math.random() * 0.7)).toFixed(1),
        color: preset.colors[i % preset.colors.length], delay: Math.round(Math.random() * 70),
      });
    }
    this.store.patch({ sparks: [...current, ...sparks] });
    this.later(() => this.store.patch({ sparks: this.store.value.sparks.filter(spark => spark.group !== group) }), 710);
  }

  showCoach(text = '', ms = 4200) {
    this.cancel(this.coachTimer);
    this.store.patch({ coach: ++this.sequence, coachText: text });
    this.coachTimer = this.later(() => this.store.patch({ coach: 0, coachText: '' }), ms);
  }

  hideCoach() {
    this.cancel(this.coachTimer);
    this.store.patch({ coach: 0, coachText: '' });
  }

  toast(text, tone, icon) {
    if (this.store.value.toast) {
      this.toastQueue.push({ text, tone, icon });
      if (this.toastQueue.length > 3) this.toastQueue.shift();
      return;
    }
    this.showToast({ text, tone, icon });
  }

  showToast(entry) {
    this.store.patch({ toast: { ...entry, id: ++this.sequence } });
    this.toastTimer = this.later(() => {
      this.store.patch({ toast: null });
      if (this.toastQueue.length) this.showToast(this.toastQueue.shift());
    }, 880);
  }

  clearToasts() {
    this.cancel(this.toastTimer);
    this.toastQueue.length = 0;
    this.store.patch({ toast: null });
  }

  reset() {
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
    this.popTimers.clear();
    this.toastQueue.length = 0;
    this.coin = null;
    this.store.reset();
  }
}

// Svelte attachment for CSS animation restarts on stable, focusable elements.
export function replayAnimation(store, key, name) {
  return node => {
    let last;
    const unsubscribe = store.subscribe(snapshot => {
      const token = snapshot[key];
      if (token === last) return;
      last = token;
      node.classList.remove(name);
      if (!token) return;
      void node.offsetWidth;
      node.classList.add(name);
    });
    const end = event => {
      if (event.target === node) node.classList.remove(name);
    };
    node.addEventListener('animationend', end);
    return () => {
      unsubscribe();
      node.removeEventListener('animationend', end);
    };
  };
}
