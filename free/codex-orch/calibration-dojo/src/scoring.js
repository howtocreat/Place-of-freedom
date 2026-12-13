(function (root) {
  "use strict";

  const EPSILON = 1e-15;
  const BIN_COUNT = 10;
  const ALPHA = 0.2;

  function probability(value) {
    if (!Number.isFinite(value) || value < 0 || value > 1) {
      throw new RangeError("Enter a probability between 0 and 1.");
    }
    return value;
  }

  function outcome(value) {
    if (value === true || value === 1) return 1;
    if (value === false || value === 0) return 0;
    throw new TypeError("The outcome must be binary.");
  }

  function clamp(value) {
    return Math.max(EPSILON, Math.min(1 - EPSILON, value));
  }

  function brier(p, actual) {
    return (probability(p) - outcome(actual)) ** 2;
  }

  function logLoss(p, actual) {
    const forecast = clamp(probability(p));
    return outcome(actual) ? -Math.log(forecast) : -Math.log1p(-forecast);
  }

  function auditBinary(records) {
    const bins = Array.from({ length: BIN_COUNT }, (_, index) => ({
      index, lower: index / BIN_COUNT, upper: (index + 1) / BIN_COUNT,
      count: 0, mean: null, observed: null, forecastSum: 0, actualSum: 0
    }));
    let eventTotal = 0;
    let brierTotal = 0;
    let lossTotal = 0;
    let confidenceTotal = 0;
    let correctTotal = 0;
    for (const record of records) {
      const p = probability(record.p);
      const actual = outcome(record.outcome);
      const bin = bins[Math.min(Math.floor(p * BIN_COUNT), BIN_COUNT - 1)];
      bin.count += 1;
      bin.forecastSum += p;
      bin.actualSum += actual;
      eventTotal += actual;
      brierTotal += brier(p, actual);
      lossTotal += logLoss(p, actual);
      confidenceTotal += Math.max(p, 1 - p);
      correctTotal += p === 0.5 ? 0.5 : Number((p > 0.5) === Boolean(actual));
    }

    const count = records.length;
    const baseRate = count ? eventTotal / count : null;
    let reliability = 0;
    let resolution = 0;
    for (const bin of bins) {
      if (bin.count) {
        bin.mean = bin.forecastSum / bin.count;
        bin.observed = bin.actualSum / bin.count;
        const weight = bin.count / count;
        reliability += weight * (bin.mean - bin.observed) ** 2;
        resolution += weight * (bin.observed - baseRate) ** 2;
      }
      delete bin.forecastSum;
      delete bin.actualSum;
    }

    const uncertainty = count ? baseRate * (1 - baseRate) : null;
    const brierScore = count ? brierTotal / count : null;
    const groupedBrier = count ? reliability - resolution + uncertainty : null;
    return {
      bins, count, baseRate, uncertainty, brier: brierScore, groupedBrier,
      reliability: count ? reliability : null,
      resolution: count ? resolution : null,
      withinBin: count ? brierScore - groupedBrier : null,
      logLoss: count ? lossTotal / count : null,
      bias: count ? (confidenceTotal - correctTotal) / count : null
    };
  }

  function interval(lower, upper, actual) {
    if (![lower, upper, actual].every(Number.isFinite) || lower >= upper) {
      throw new RangeError("Enter finite bounds with the lower bound below the upper bound.");
    }
    const width = upper - lower;
    const miss = Math.max(lower - actual, actual - upper, 0);
    const score = width + (2 / ALPHA) * miss;
    if (!Number.isFinite(score)) throw new RangeError("The interval score is outside the numeric range.");
    return { hit: miss === 0, width, score };
  }

  function auditIntervals(records) {
    const count = records.length;
    let hits = 0;
    let below = 0;
    let above = 0;
    for (const { lower, upper, actual } of records) {
      if (interval(lower, upper, actual).hit) hits += 1;
      else if (actual < lower) below += 1;
      else above += 1;
    }
    return { count, hits, below, above, coverage: count ? hits / count : null };
  }

  function logit(p) {
    const safe = clamp(probability(p));
    return Math.log(safe) - Math.log1p(-safe);
  }

  function sigmoid(x) {
    const tail = Math.exp(-Math.abs(x));
    return x >= 0 ? 1 / (1 + tail) : tail / (1 + tail);
  }

  function calibrate(p, temperature) {
    if (!Number.isFinite(temperature) || temperature <= 0) {
      throw new RangeError("Temperature must be positive and finite.");
    }
    return sigmoid(logit(p) / temperature);
  }

  function fitTemperature(records) {
    const samples = records.map(({ p, outcome: actual }) => ({ z: logit(p), y: outcome(actual) }));
    if (!samples.some(({ z }) => z !== 0)) return null;

    // Log loss is convex in inverse temperature. Its derivative is monotone.
    let low = 0.05;
    let high = 20;
    function gradient(beta) {
      return samples.reduce((sum, { z, y }) => {
        const residual = y ? -sigmoid(-beta * z) : sigmoid(beta * z);
        return sum + z * residual;
      }, 0);
    }

    let beta;
    let atLimit = true;
    if (gradient(low) >= 0) beta = low;
    else if (gradient(high) <= 0) beta = high;
    else {
      atLimit = false;
      for (let step = 0; step < 64; step += 1) {
        const midpoint = (low + high) / 2;
        if (gradient(midpoint) > 0) high = midpoint;
        else low = midpoint;
      }
      beta = (low + high) / 2;
    }

    const temperature = 1 / beta;
    // Softplus evaluates negative log-likelihood even when q rounds to 0 or 1.
    const loss = samples.reduce((sum, { z, y }) => {
      const error = (y ? -1 : 1) * z * beta;
      return sum + Math.max(error, 0) + Math.log1p(Math.exp(-Math.abs(error)));
    }, 0);
    return { temperature, atLimit, logLoss: loss / samples.length };
  }

  const scoring = Object.freeze({
    brier, logLoss, auditBinary, interval, auditIntervals, calibrate, fitTemperature
  });
  if (typeof module === "object" && module.exports) module.exports = scoring;
  else root.DojoScoring = scoring;
})(globalThis);
