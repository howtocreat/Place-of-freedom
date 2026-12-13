(function (root) {
  "use strict";

  const KEY = "calibration-dojo-v1";
  const VERSION = 1;
  const MAX_TITLE = 200;
  const MAX_IMPORT = 10 * 1024 * 1024;
  const empty = () => ({ version: VERSION, practice: [], predictions: [] });
  const copy = (value) => JSON.parse(JSON.stringify(value));
  const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

  function validDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(value + "T00:00:00.000Z");
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }

  function validTime(value) {
    if (typeof value !== "string") return false;
    const parsed = new Date(value);
    return Number.isFinite(parsed.getTime()) && parsed.toISOString() === value;
  }

  function validID(value) {
    return typeof value === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(value);
  }

  function validP(p) {
    return Number.isFinite(p) && p >= 0.01 && p <= 0.99;
  }

  function create({ questionBank, scoring, getStorage = () => root.localStorage }) {
    const questionByID = new Map(questionBank.questions.map((question) => [question.id, question]));
    let state = empty();
    let backend;
    let warning = "";

    function normalizePractice(record) {
      if (!isObject(record) || !validID(record.id) || !validTime(record.at)) {
        throw new Error("A practice entry has an invalid ID or timestamp.");
      }
      const question = questionByID.get(record.questionId);
      if (!question || question.mode !== record.mode || question.category !== record.category) {
        throw new Error("A practice entry does not match the question bank.");
      }
      const base = { id: record.id, questionId: question.id, mode: question.mode, category: question.category, at: record.at };
      if (question.mode === "binary") {
        if (!validP(record.p)) throw new Error("A practice probability must be between 1% and 99%.");
        return { ...base, p: record.p, outcome: question.answer };
      }
      scoring.interval(record.lower, record.upper, question.answer);
      return { ...base, lower: record.lower, upper: record.upper, actual: question.answer };
    }

    function normalizePrediction(record) {
      if (!isObject(record) || !validID(record.id) || !validTime(record.createdAt)) {
        throw new Error("A prediction has an invalid ID or timestamp.");
      }
      const { id, p, due, category, outcome, createdAt, resolvedAt } = record;
      const title = typeof record.title === "string" ? record.title.trim() : "";
      if (!title || title.length > MAX_TITLE) throw new Error("Enter a title of 1 to 200 characters.");
      if (!validP(p)) throw new Error("Enter a probability between 1% and 99%.");
      if (!questionBank.categories.includes(category)) throw new Error("Select a prediction category.");
      if (!validDate(due)) throw new Error("Enter a valid due date.");
      if (!(outcome === null && resolvedAt === null) &&
          !(typeof outcome === "boolean" && validTime(resolvedAt) && resolvedAt >= createdAt)) {
        throw new Error("A prediction has an invalid resolution.");
      }
      return { id, title, p, due, category, outcome, createdAt, resolvedAt };
    }

    function unique(items, normalize) {
      const entries = items.map(normalize);
      if (new Set(entries.map(({ id }) => id)).size !== entries.length) {
        throw new Error("The history contains duplicate record IDs.");
      }
      return entries;
    }

    function parse(json) {
      const value = JSON.parse(json);
      if (!isObject(value) || value.version !== VERSION ||
          !Array.isArray(value.practice) || !Array.isArray(value.predictions)) {
        throw new Error("Choose a version 1 Calibration Dojo history file.");
      }
      return {
        version: VERSION,
        practice: unique(value.practice, normalizePractice),
        predictions: unique(value.predictions, normalizePrediction)
      };
    }

    function read() {
      if (!backend) return;
      try {
        const saved = backend.getItem(KEY);
        if (saved !== null) state = parse(saved);
        else state = empty();
      } catch {
        backend = null;
        warning = "Saved history could not be read. This tab is using temporary storage.";
      }
    }

    try {
      backend = getStorage();
      if (!backend) throw new Error("Storage unavailable");
      read();
    } catch {
      warning = "Browser storage is unavailable. This tab is using temporary storage.";
    }

    function save(next) {
      state = next;
      if (!backend) return;
      try {
        backend.setItem(KEY, JSON.stringify(state));
      } catch {
        backend = null;
        warning = "Browser storage could not save your history. Export it before closing this tab.";
      }
    }

    function newID() {
      if (root.crypto && typeof root.crypto.randomUUID === "function") return root.crypto.randomUUID();
      return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
    }

    function recordPractice(questionId, estimate) {
      read();
      const question = questionByID.get(questionId);
      if (!question) throw new Error("Unknown question.");
      const record = normalizePractice({
        ...estimate, id: newID(), questionId, mode: question.mode, category: question.category, at: new Date().toISOString()
      });
      save({ ...state, practice: [...state.practice, record] });
      return copy(record);
    }

    function addPrediction(fields) {
      read();
      const record = normalizePrediction({
        ...fields, id: newID(), createdAt: new Date().toISOString(), outcome: null, resolvedAt: null
      });
      save({ ...state, predictions: [...state.predictions, record] });
      return copy(record);
    }

    function resolvePrediction(id, outcome) {
      read();
      if (typeof outcome !== "boolean") throw new Error("Choose True or False.");
      const current = state.predictions.find((record) => record.id === id);
      if (!current) throw new Error("This prediction is missing from the log.");
      if (current.outcome !== null) throw new Error("This prediction already has an outcome.");
      const updated = normalizePrediction({
        ...current, outcome, resolvedAt: new Date().toISOString()
      });
      save({ ...state, predictions: state.predictions.map((record) => record.id === id ? updated : record) });
      return copy(updated);
    }

    function mergeRecords(current, incoming, predictions = false) {
      const records = new Map(current.map((record) => [record.id, record]));
      for (const record of incoming) {
        const previous = records.get(record.id);
        if (!previous) records.set(record.id, record);
        else if (predictions) {
          const { outcome, resolvedAt, ...forecast } = record;
          const { outcome: priorOutcome, resolvedAt: priorDate, ...priorForecast } = previous;
          if (JSON.stringify(forecast) !== JSON.stringify(priorForecast) ||
              (outcome !== null && priorOutcome !== null && outcome !== priorOutcome)) {
            throw new Error("An imported prediction conflicts with this history.");
          }
          if (outcome !== null && (priorOutcome === null || resolvedAt < priorDate)) records.set(record.id, record);
        } else if (JSON.stringify(previous) !== JSON.stringify(record)) {
          throw new Error("An imported practice entry conflicts with this history.");
        }
      }
      return Array.from(records.values());
    }

    function importJSON(json) {
      if (typeof json !== "string" || json.length > MAX_IMPORT) {
        throw new Error("Choose a JSON history file under 10 MB.");
      }
      const incoming = parse(json);
      read();
      const practice = mergeRecords(state.practice, incoming.practice);
      const predictions = mergeRecords(state.predictions, incoming.predictions, true);
      const added = practice.length + predictions.length - state.practice.length - state.predictions.length;
      save({ version: VERSION, practice, predictions });
      return added;
    }

    return Object.freeze({
      snapshot: () => copy(state),
      warning: () => warning,
      recordPractice, addPrediction, resolvePrediction, importJSON,
      exportJSON: () => { read(); return JSON.stringify(state, null, 2); },
      refresh: read
    });
  }

  const storage = Object.freeze({ create, maxImport: MAX_IMPORT, key: KEY });
  if (typeof module === "object" && module.exports) module.exports = storage;
  else root.DojoStorage = storage;
})(globalThis);
