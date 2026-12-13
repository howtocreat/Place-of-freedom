(function (root) {
  'use strict';

  const actions = Object.freeze(['left', 'right', 'dash', 'strike', 'guard']);
  const labels = Object.freeze(['Left Dodge', 'Right Dodge', 'Dash In', 'Strike', 'Feint / Guard']);
  const contexts = Object.freeze({ low: 'Low HP', hit: 'Post-Hit', tell: 'After Telegraph' });
  const maxEntropy = Math.log2(actions.length);
  const alpha = 0.35;

  function entropy(probabilities) {
    return probabilities.reduce((bits, p) => p > 0 ? bits - p * Math.log2(p) : bits, 0);
  }

  class Predictor {
    constructor({ halfLife = 24, contextWeight = 2, sequenceWeight = 2.6 } = {}) {
      this.decay = Math.pow(0.5, 1 / halfLife);
      this.contextWeight = contextWeight;
      this.sequenceWeight = sequenceWeight;
      this.rows = new Map();
      this.history = [];
      this.samples = 0;
      this.scored = 0;
      this.correct = 0;
      this.recent = [];
      this.timeline = [];
      this.averageEntropy = 0;
      this.strongest = null;
    }

    keys(context) {
      const last = this.history.at(-1);
      const previous = this.history.at(-2);
      const keys = [{ key: 'base', title: 'Overall', weight: 0.8, min: 7, prefix: '' }];
      if (last !== undefined) {
        keys.push({ key: 'order1:' + last, title: 'After ' + labels[last], weight: 1.25, min: 3, prefix: ' → ' });
      }
      if (previous !== undefined) {
        keys.push({ key: 'order2:' + previous + ',' + last, title: labels[previous] + ' → ' + labels[last],
          weight: this.sequenceWeight, min: 3, prefix: ' → ' });
      }
      for (const [id, title] of Object.entries(contexts)) {
        if (context[id]) keys.push({ key: id, title, weight: this.contextWeight, min: 3, prefix: ' ' });
      }
      return keys;
    }

    counts(key) {
      const row = this.rows.get(key);
      const factor = row ? this.decay ** (this.samples - row.sample) : 0;
      return row ? row.counts.map(count => count * factor) : actions.map(() => 0);
    }

    forecast(context = {}) {
      const mixed = actions.map(() => 0);
      const candidates = [];
      let totalWeight = 0;
      for (const signal of this.keys(context)) {
        const counts = this.counts(signal.key);
        const support = counts.reduce((total, count) => total + count, 0);
        if (!support) continue;
        const weight = signal.weight * support / (support + 2);
        const posterior = counts.map(count => (count + alpha) / (support + actions.length * alpha));
        posterior.forEach((p, i) => { mixed[i] += p * weight; });
        totalWeight += weight;
        if (support >= signal.min) {
          const i = posterior.indexOf(Math.max(...posterior));
          candidates.push({ key: signal.key, action: actions[i], probability: posterior[i], support,
            label: signal.prefix ? signal.title + signal.prefix + labels[i] : 'Frequent ' + labels[i] });
        }
      }
      const probabilities = mixed.map(value => totalWeight ? value / totalWeight : 1 / actions.length);
      const confidence = Math.max(...probabilities);
      const index = probabilities.indexOf(confidence);
      const action = probabilities.filter(p => Math.abs(p - confidence) < 1e-9).length === 1 ? actions[index] : null;
      const pattern = candidates.filter(item => item.action === action && item.probability >= 0.64)
        .sort((a, b) => b.probability - a.probability)[0] || null;
      return { probabilities, action, confidence, entropy: entropy(probabilities), pattern };
    }

    observe(action, context = {}, time = 0) {
      const index = actions.indexOf(action);
      if (index < 0) throw new RangeError('Unknown player action: ' + action);
      const before = this.forecast(context);
      const rows = this.keys(context).map(({ key }) => [key, this.counts(key)]);
      this.samples++;
      this.averageEntropy += (before.entropy - this.averageEntropy) / this.samples;
      if (before.action) {
        const correct = Number(before.action === action);
        this.correct += correct;
        this.scored++;
        this.recent.push(correct);
        if (this.recent.length > 24) this.recent.shift();
        this.timeline.push({ time, accuracy: this.recent.reduce((sum, hit) => sum + hit, 0) / this.recent.length });
        if (this.timeline.length > 900) this.timeline.shift();
      }
      for (const [key, counts] of rows) {
        this.rows.set(key, { counts: counts.map((count, i) => count * this.decay + Number(i === index)), sample: this.samples });
      }
      this.history.push(index);
      if (this.history.length > 2) this.history.shift();
      const after = this.forecast(context);
      for (const { pattern } of [before, after]) {
        if (pattern && (!this.strongest || pattern.probability > this.strongest.probability)) {
          this.strongest = pattern;
        }
      }
      return before;
    }

    get accuracy() {
      return this.scored ? this.correct / this.scored : null;
    }
  }

  const api = { Predictor, actions, labels, maxEntropy, entropy };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BossMind = { Brain: api };
})(globalThis);
