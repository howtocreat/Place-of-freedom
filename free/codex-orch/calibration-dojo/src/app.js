(function () {
  "use strict";

  const scoring = globalThis.DojoScoring;
  const questionBank = globalThis.DojoQuestions;
  const storage = globalThis.DojoStorage.create({ questionBank, scoring });
  const { categories, questions } = questionBank;
  const byID = new Map(questions.map((question) => [question.id, question]));
  const $ = (id) => document.getElementById(id);
  const views = ["practice", "audit", "log"];
  const sessions = new Map();
  const sessionLimit = 10;
  const dateFormat = new Intl.DateTimeFormat("en-US", {
    year: "numeric", month: "short", day: "numeric", timeZone: "UTC"
  });
  const narrowPlot = window.matchMedia("(max-width: 590px)");
  const numberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 8 });
  let mode = "binary";
  let activeView = "";
  let temperatureFit = null;

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function icon(name) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const use = document.createElementNS(svg.namespaceURI, "use");
    svg.setAttribute("class", "icon");
    svg.setAttribute("aria-hidden", "true");
    use.setAttribute("href", "#i-" + name);
    svg.append(use);
    return svg;
  }

  function fixed(value) {
    return value === null ? "—" : value.toFixed(3);
  }

  function percent(value, precision = 0) {
    return value === null ? "—" : (value * 100).toFixed(precision) + "%";
  }

  function plural(count, noun, many = noun + "s") {
    return count + " " + (count === 1 ? noun : many);
  }

  function chooseSession() {
    const category = $("practice-category").value;
    const key = mode + "|" + category;
    if (!sessions.has(key)) newSession(false);
    return sessions.get(key);
  }

  function newSession(focus = true) {
    const category = $("practice-category").value;
    const key = mode + "|" + category;
    const prior = sessions.get(key);
    const available = questions.filter((q) => q.mode === mode && (!category || q.category === category));
    const attempts = new Map();
    for (const record of storage.snapshot().practice) {
      attempts.set(record.questionId, (attempts.get(record.questionId) || 0) + 1);
    }
    // Favor less-practiced items and vary the order within each attempt count.
    const fresh = available.map((q) => ({
      q, order: Math.random(), attempts: attempts.get(q.id) || 0
    })).sort((a, b) => a.attempts - b.attempts || a.order - b.order).map(({ q }) => q.id);
    if (!prior && !category && attempts.size === 0) {
      const starter = mode === "binary" ? "venus-spin" : "moon-distance";
      fresh.splice(fresh.indexOf(starter), 1);
      fresh.unshift(starter);
    } else if (prior && fresh[0] === prior.ids[0] && fresh.length > 1) {
      [fresh[0], fresh[1]] = [fresh[1], fresh[0]];
    }

    sessions.set(key, { ids: fresh.slice(0, sessionLimit), position: 0, results: new Map() });
    if (focus) renderPractice(true);
  }

  function clearPracticeError() {
    $("practice-error").hidden = true;
    $("interval-lower").removeAttribute("aria-invalid");
    $("interval-upper").removeAttribute("aria-invalid");
  }

  function renderPractice(focus = false) {
    const session = chooseSession();
    const { ids, position } = session;
    const completed = position === ids.length;
    $("session-label").textContent = completed ? "Session complete" : "Question " + (position + 1) + " of " + ids.length;
    $("session-progress").replaceChildren(...ids.map((id, index) => {
      const style = index === position ? "current" : index < position ? (session.results.has(id) ? "complete" : "skipped") : "";
      return element("span", undefined, style);
    }));
    $("question-content").hidden = completed;
    $("session-end").hidden = !completed;
    clearPracticeError();

    if (completed) {
      $("question-category").textContent = $("practice-category").value || "All categories";
      const answered = session.results.size;
      const skipped = ids.length - answered;
      const results = Array.from(session.results.values());
      const score = mode === "binary" ? scoring.auditBinary(results) : scoring.auditIntervals(results);
      const summary = answered
        ? mode === "binary" ? " Mean Brier " + fixed(score.brier) + "." : " Coverage " + percent(score.coverage) + "."
        : "";
      $("session-summary").textContent = answered + " answered · " + skipped + " skipped." + summary;
      if (focus) $("session-end").querySelector("h2").focus();
      return;
    }

    const question = byID.get(ids[position]);
    const result = session.results.get(question.id);
    const settled = Boolean(result);
    $("question-category").textContent = question.category;
    $("question-instruction").textContent = mode === "binary" ? "Estimate the probability this is true" : "Estimate an 80% confidence interval";
    $("question-prompt").textContent = question.prompt;
    $("binary-fields").hidden = mode !== "binary";
    $("interval-fields").hidden = mode !== "interval";
    $("probability").disabled = settled;
    $("probability").value = result && mode === "binary" ? Math.round(result.p * 100) : 50;
    $("interval-lower").disabled = settled;
    $("interval-upper").disabled = settled;
    $("interval-lower").value = result && mode === "interval" ? result.lower : "";
    $("interval-upper").value = result && mode === "interval" ? result.upper : "";
    for (const node of $("interval-fields").querySelectorAll(".unit")) {
      node.textContent = question.unit ? "(" + question.unit + ")" : "";
    }
    $("submit-forecast").hidden = settled;
    const next = $("next-question");
    next.textContent = settled ? (position + 1 === ids.length ? "Finish session" : "Next question") : "Skip question";
    next.classList.toggle("ghost", !settled);
    next.classList.toggle("primary", settled);
    if (settled) next.append(icon("arrow"));
    renderPayoff();
    renderReveal(question, result);
    if (focus) $("question-prompt").focus();
  }

  function renderPayoff() {
    const count = Number($("probability").value);
    const p = count / 100;
    $("probability").style.setProperty("--fill", percent((count - 1) / 98, 2));
    $("probability-value").value = count + "%";
    $("probability").setAttribute("aria-valuetext", count + "% probability of true");
    const values = [
      ["true-brier", scoring.brier(p, true), 1],
      ["false-brier", scoring.brier(p, false), 1],
      ["true-log", scoring.logLoss(p, true), -Math.log(0.01)],
      ["false-log", scoring.logLoss(p, false), -Math.log(0.01)]
    ];
    for (const [id, score, max] of values) {
      $(id).textContent = fixed(score);
      $(id + "-meter").style.width = percent(Math.min(1, score / max), 2);
    }
  }

  function renderReveal(question, result) {
    const container = $("reveal");
    container.hidden = !result;
    container.replaceChildren();
    if (!result) return;

    let answer;
    let score;
    if (question.mode === "binary") {
      answer = "Answer · " + (question.answer ? "True" : "False");
      score = "Brier " + fixed(scoring.brier(result.p, result.outcome)) +
        " · Log loss " + fixed(scoring.logLoss(result.p, result.outcome));
    } else {
      const interval = scoring.interval(result.lower, result.upper, question.answer);
      answer = (interval.hit ? "Inside your interval" : "Outside your interval") +
        " · " + numberFormat.format(question.answer) + (question.unit === "%" ? "%" : " " + question.unit);
      score = "Interval score " + numberFormat.format(interval.score);
    }

    const row = element("div", undefined, "reveal-top");
    row.append(element("strong", answer), element("span", score, "reveal-score"));
    const source = element(question.source.url ? "a" : "span", question.source.label, "reveal-source");
    if (question.source.url) {
      source.href = question.source.url;
      source.target = "_blank";
      source.rel = "noopener noreferrer";
      source.append(icon("external"));
    }
    container.append(row, element("p", question.explanation), source);
  }

  function submitPractice(event) {
    event.preventDefault();
    clearPracticeError();
    const session = chooseSession();
    const id = session.ids[session.position];
    if (!id || session.results.has(id)) return;

    let estimate;
    if (mode === "binary") estimate = { p: Number($("probability").value) / 100 };
    else {
      const lower = $("interval-lower").valueAsNumber;
      const upper = $("interval-upper").valueAsNumber;
      if (!Number.isFinite(lower) || !Number.isFinite(upper) || lower >= upper) {
        practiceError("Enter two finite bounds with the lower bound below the upper bound.", true);
        return;
      }
      estimate = { lower, upper };
    }
    try {
      session.results.set(id, storage.recordPractice(id, estimate));
      renderPractice();
      refreshData();
      $("next-question").focus();
    } catch (error) {
      practiceError(error.message, mode === "interval");
    }
  }

  function practiceError(message, focusInput) {
    $("practice-error").textContent = message;
    $("practice-error").hidden = false;
    if (focusInput) {
      $("interval-lower").setAttribute("aria-invalid", "true");
      $("interval-upper").setAttribute("aria-invalid", "true");
      (Number.isFinite($("interval-lower").valueAsNumber) && !Number.isFinite($("interval-upper").valueAsNumber)
        ? $("interval-upper") : $("interval-lower")).focus();
    }
  }

  function nextQuestion() {
    const session = chooseSession();
    if (session.position < session.ids.length) {
      session.position += 1;
      renderPractice(true);
    }
  }

  function graph(target, note, data, compact) {
    const x0 = 43;
    const y0 = 13;
    const width = compact ? 269 : 470;
    const height = compact ? 195 : 264;
    const right = x0 + width;
    const bottom = y0 + height;
    const ticks = [0, .25, .5, .75, 1];
    const x = (p) => x0 + p * width;
    const y = (p) => bottom - p * height;
    const plot = data.bins.filter((bin) => bin.count);
    const maxCount = Math.max(1, ...plot.map(({ count }) => count));
    const points = plot.map((bin) => x(bin.mean) + "," + y(bin.observed)).join(" ");
    const maxRadius = compact ? 8 : 10;
    const describe = (bin) => (bin.index * 10) + "–" + ((bin.index + 1) * 10) + "% bin · " +
      percent(bin.mean, 1) + " mean forecast · " + percent(bin.observed, 1) + " observed · n = " + bin.count;
    const grid = ticks.map((tick) =>
      '<path class="gridline" d="M' + x(tick) + ' ' + y0 + 'V' + bottom +
      ' M' + x0 + ' ' + y(tick) + 'H' + right + '"/>' +
      '<text x="' + x(tick) + '" y="' + (bottom + 17) + '" text-anchor="middle">' + percent(tick) + '</text>' +
      '<text x="' + (x0 - 8) + '" y="' + (y(tick) + 3) + '" text-anchor="end">' + percent(tick) + '</text>'
    ).join("");
    const circles = plot.map((bin, index) =>
      '<circle class="bin-point" tabindex="0" data-bin="' + index + '" role="img"' +
      ' cx="' + x(bin.mean) + '" cy="' + y(bin.observed) + '" r="' + maxRadius * Math.sqrt(bin.count / maxCount) +
      '" aria-label="' + describe(bin) + '"><title>' + describe(bin) + '</title></circle>'
    ).join("");
    target.innerHTML =
      '<svg viewBox="0 0 ' + (right + 18) + ' ' + (bottom + 45) + '" role="group" aria-label="Reliability diagram">' +
      '<rect class="plot-border" x="' + x0 + '" y="' + y0 + '" width="' + width + '" height="' + height + '"/>' +
      grid + '<path class="diagonal" d="M' + x0 + ' ' + bottom + 'L' + right + ' ' + y0 + '"/>' +
      (plot.length > 1 ? '<polyline class="observed-line" points="' + points + '"/>' : "") + circles +
      '<text class="axis-label" x="' + (x0 + width / 2) + '" y="' + (bottom + 36) +
      '" text-anchor="middle">MEAN FORECAST</text>' +
      '<text class="axis-label" transform="translate(9 ' + (y0 + height / 2) +
      ') rotate(-90)" text-anchor="middle">OBSERVED</text></svg>';

    const legend = element("div", undefined, "chart-key");
    const reference = element("span");
    reference.append(element("i"), "Perfect calibration");
    legend.append(reference);
    if (plot.length) {
      const labeled = element("span");
      labeled.append(element("i", undefined, "key-dot"), "Your forecasts");
      legend.append(labeled);
    }
    const defaultCopy = data.count
      ? "Focus or hover a dot to inspect its bin."
      : "Resolve a binary forecast to plot your first point.";
    const detail = element("p", defaultCopy);
    note.replaceChildren(legend, detail);
    for (const point of target.querySelectorAll(".bin-point")) {
      const show = () => { detail.textContent = describe(plot[Number(point.dataset.bin)]); };
      const reset = () => { detail.textContent = defaultCopy; };
      point.addEventListener("focus", show);
      point.addEventListener("pointerenter", show);
      point.addEventListener("blur", reset);
      point.addEventListener("pointerleave", () => { if (document.activeElement !== point) reset(); });
      point.addEventListener("click", () => { point.focus(); show(); });
    }
  }

  function resolvedBinary(state) {
    return [
      ...state.practice.filter(({ mode: kind }) => kind === "binary"),
      ...state.predictions.filter(({ outcome }) => outcome !== null)
    ];
  }

  function renderPracticeChart(state) {
    const data = scoring.auditBinary(resolvedBinary(state));
    $("practice-sample").textContent = plural(data.count, "resolved forecast");
    graph($("practice-chart"), $("practice-chart-note"), data, true);
  }

  function renderAudit(state) {
    const category = $("audit-category").value;
    const source = $("audit-source").value;
    const match = (record) => !category || record.category === category;
    const practice = source === "personal" ? [] : state.practice.filter(match);
    const personal = source === "practice" ? [] : state.predictions.filter((record) => record.outcome !== null && match(record));
    const binary = practice.filter((record) => record.mode === "binary").concat(personal);
    const intervals = practice.filter((record) => record.mode === "interval");
    const data = scoring.auditBinary(binary);
    const coverage = scoring.auditIntervals(intervals);
    $("audit-sample").textContent = plural(data.count, "binary forecast") + " · " + plural(coverage.count, "interval");
    const bias = data.bias === null || Math.abs(data.bias) < 0.0005 ? 0 : data.bias;
    const biasValue = data.bias === null ? "—" : (bias > 0 ? "+" : "") + (bias * 100).toFixed(1) + " pp";
    const biasLabel = data.bias === null ? "Confidence minus accuracy" :
      bias > 0 ? "Overconfidence" : bias < 0 ? "Underconfidence" : "Confidence matched accuracy";
    const metrics = [
      ["Mean Brier", fixed(data.brier), "Squared probability error"],
      ["Mean log loss", fixed(data.logLoss), "Natural-log penalty"],
      ["Confidence bias", biasValue, biasLabel],
      ["Interval coverage", percent(coverage.coverage), "80% target"]
    ];
    $("audit-metrics").replaceChildren(...metrics.map(([label, value, description]) => {
      const card = element("div", undefined, "panel metric");
      card.append(element("h2", label), element("strong", value), element("p", description));
      return card;
    }));
    const components = [
      ["Reliability", data.reliability], ["Resolution", data.resolution], ["Uncertainty", data.uncertainty],
      ["Grouped Brier", data.groupedBrier], ["Within-bin adjustment", data.withinBin]
    ];
    $("audit-components").replaceChildren(...components.map(([label, value]) => {
      const row = element("div");
      row.append(element("dt", label), element("dd", fixed(value)));
      return row;
    }));
    graph($("audit-chart"), $("audit-chart-note"), data, narrowPlot.matches);
    temperatureFit = binary.length >= 5 ? scoring.fitTemperature(binary) : null;
    $("temperature-control").hidden = !temperatureFit;
    if (temperatureFit) {
      const { temperature, atLimit } = temperatureFit;
      $("temperature-note").textContent = "Fitted T = " + temperature.toFixed(2) +
        (atLimit ? " (fit limit)." : ".") + " Estimated on this history." +
        (binary.length < 25 ? " Small sample." : "");
      renderTemperature();
    } else {
      $("temperature-note").textContent = binary.length < 5
        ? "Use at least 5 resolved binary forecasts to estimate a temperature."
        : "At least one forecast needs a probability other than 50%.";
    }
    $("coverage-fill").style.width = percent(coverage.coverage || 0, 2);
    $("coverage-description").textContent = coverage.count
      ? coverage.hits + " of " + coverage.count + " inside · " + coverage.below + " below · " + coverage.above + " above"
      : "Submit an interval in practice to see how often your bounds capture the answer.";
  }

  function renderTemperature() {
    if (!temperatureFit) return;
    const p = Number($("temperature-slider").value) / 100;
    $("temperature-slider").style.setProperty("--fill", percent((p - .01) / .98, 2));
    $("original-probability").textContent = percent(p) + " original";
    $("calibrated-probability").value = percent(scoring.calibrate(p, temperatureFit.temperature), 1) + " adjusted";
  }

  function localDate() {
    const now = new Date();
    return now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
  }

  function renderLog(state) {
    const filter = $("log-filter").value;
    const predictions = state.predictions.slice().sort((a, b) => {
      if ((a.outcome === null) !== (b.outcome === null)) return a.outcome === null ? -1 : 1;
      if (a.outcome === null) return a.due.localeCompare(b.due);
      return b.resolvedAt.localeCompare(a.resolvedAt);
    });
    const open = predictions.filter(({ outcome }) => outcome === null).length;
    $("entry-count").textContent = open + " open · " + (predictions.length - open) + " resolved";
    const shown = predictions.filter(({ outcome }) => filter === "all" || (filter === "open" ? outcome === null : outcome !== null));
    const today = localDate();
    const entries = shown.map((record) => {
      const article = element("article", undefined, "prediction-item");
      const row = element("div", undefined, "prediction-meta");
      const due = element("time", "Due " + dateFormat.format(new Date(record.due + "T00:00:00Z")));
      due.dateTime = record.due;
      if (record.outcome === null && record.due <= today) {
        due.className = "due";
        due.textContent += record.due === today ? " · today" : " · overdue";
      }
      row.append(element("strong", numberFormat.format(record.p * 100) + "%"), element("span", record.category), due);
      article.append(element("h3", record.title), row);
      if (record.outcome === null) {
        const controls = element("div", undefined, "resolve");
        controls.append(element("span", "Resolve as", "muted"));
        for (const outcome of [true, false]) {
          const label = outcome ? "True" : "False";
          const button = element("button", label, "button secondary");
          button.type = "button";
          button.setAttribute("aria-label", "Resolve as " + label + ": " + record.title);
          button.addEventListener("click", () => resolve(record.id, outcome));
          controls.append(button);
        }
        article.append(controls);
      } else {
        row.append(element("strong", record.outcome ? "True" : "False"),
          element("span", "Brier " + fixed(scoring.brier(record.p, record.outcome))));
      }
      return article;
    });
    if (!entries.length) {
      entries.push(element("p", predictions.length ? "No predictions match this filter." : "Your first prediction will appear here.", "empty-log"));
    }
    $("prediction-list").replaceChildren(...entries);
  }

  function logStatus(message, error = false) {
    const status = $("log-status");
    status.textContent = message;
    status.classList.toggle("error", error);
    status.hidden = false;
  }

  function resolve(id, outcome) {
    try {
      storage.resolvePrediction(id, outcome);
      refreshData();
      logStatus("Prediction resolved as " + (outcome ? "True." : "False."));
      $("log-filter").focus();
    } catch (error) {
      logStatus(error.message, true);
    }
  }

  function addPrediction(event) {
    event.preventDefault();
    try {
      storage.addPrediction({
        title: $("prediction-title").value,
        p: $("prediction-probability").valueAsNumber / 100,
        due: $("prediction-due").value,
        category: $("prediction-category").value
      });
      event.currentTarget.reset();
      $("prediction-due").value = localDate();
      $("log-filter").value = "all";
      refreshData();
      logStatus("Prediction added.");
      $("prediction-title").focus();
    } catch (error) {
      logStatus(error.message, true);
    }
  }

  function exportHistory() {
    const url = URL.createObjectURL(new Blob([storage.exportJSON()], { type: "application/json" }));
    const download = element("a");
    download.href = url;
    download.download = "calibration-dojo-" + localDate() + ".json";
    document.body.append(download);
    download.click();
    download.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    refreshData();
  }

  async function importHistory(event) {
    const input = event.currentTarget;
    const file = input.files[0];
    if (!file) return;
    try {
      if (file.size > globalThis.DojoStorage.maxImport) throw new Error("Choose a JSON history file under 10 MB.");
      const added = storage.importJSON(await file.text());
      refreshData();
      logStatus("History merged. " + plural(added, "new record") + ".");
    } catch (error) {
      logStatus(error instanceof SyntaxError ? "This file does not contain valid JSON." : error.message, true);
    } finally {
      input.value = "";
    }
  }

  function refreshData() {
    const warning = storage.warning();
    $("storage-warning").textContent = warning;
    $("storage-warning").hidden = !warning;
    const state = storage.snapshot();
    if (activeView === "practice") renderPracticeChart(state);
    else if (activeView === "audit") renderAudit(state);
    else if (activeView === "log") renderLog(state);
  }

  function showView(view, updateURL = true, focus = true) {
    if (!views.includes(view)) return;
    if (view === activeView) return;
    activeView = view;
    for (const name of views) $(name).hidden = name !== view;
    for (const link of document.querySelectorAll("[data-view]")) {
      if (link.dataset.view === view) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    if (updateURL) history.pushState(null, "", "#" + view);
    if (focus) {
      window.scrollTo(0, 0);
      $(view + "-title").focus({ preventScroll: true });
    }
    refreshData();
  }

  for (const id of ["practice-category", "audit-category", "prediction-category"]) {
    for (const category of categories) {
      const option = element("option", category);
      option.value = category;
      $(id).append(option);
    }
  }
  $("prediction-due").value = localDate();
  $("bank-summary").replaceChildren(plural(questions.length, "question"), element("i"), plural(categories.length, "category", "categories"));

  document.addEventListener("click", (event) => {
    const anchor = event.target.closest("a[href^='#']");
    if (!anchor || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const view = anchor.hash.slice(1);
    if (!views.includes(view)) return;
    event.preventDefault();
    showView(view);
  });
  window.addEventListener("popstate", () => showView(location.hash.slice(1) || "practice", false));
  window.addEventListener("hashchange", () => showView(location.hash.slice(1) || "practice", false));
  window.addEventListener("storage", (event) => {
    if (event.key === globalThis.DojoStorage.key || event.key === null) {
      storage.refresh();
      refreshData();
    }
  });

  for (const button of document.querySelectorAll("[data-mode]")) {
    button.addEventListener("click", () => {
      if (button.dataset.mode === mode) return;
      mode = button.dataset.mode;
      for (const tab of document.querySelectorAll("[data-mode]")) {
        tab.setAttribute("aria-pressed", String(tab.dataset.mode === mode));
      }
      renderPractice();
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.isComposing ||
        event.target.matches("textarea, select, [contenteditable], input:not([type='range'])")) return;
    if (["1", "2", "3"].includes(event.key)) {
      event.preventDefault();
      showView(views[Number(event.key) - 1]);
    } else if (activeView === "practice" && !$("question-content").hidden) {
      if (event.key.toLowerCase() === "n") {
        event.preventDefault();
        nextQuestion();
      } else if ((event.key === "[" || event.key === "]") && mode === "binary" && !$("probability").disabled) {
        event.preventDefault();
        const increment = event.key === "[" ? -5 : 5;
        $("probability").value = Number($("probability").value) + increment;
        renderPayoff();
      } else if (event.key === "Enter" && event.target === $("probability") && !$("probability").disabled) {
        event.preventDefault();
        $("practice-form").requestSubmit($("submit-forecast"));
      } else if (event.key === "Enter" && event.target.matches("body, #question-prompt") && !$("submit-forecast").hidden) {
        event.preventDefault();
        $("practice-form").requestSubmit($("submit-forecast"));
      }
    }
  });

  $("probability").addEventListener("input", renderPayoff);
  $("practice-category").addEventListener("change", () => renderPractice());
  $("practice-form").addEventListener("submit", submitPractice);
  $("next-question").addEventListener("click", nextQuestion);
  $("new-session").addEventListener("click", () => newSession());
  $("interval-lower").addEventListener("input", clearPracticeError);
  $("interval-upper").addEventListener("input", clearPracticeError);
  $("audit-source").addEventListener("change", refreshData);
  $("audit-category").addEventListener("change", refreshData);
  $("temperature-slider").addEventListener("input", renderTemperature);
  narrowPlot.addEventListener("change", () => { if (activeView === "audit") refreshData(); });
  $("prediction-form").addEventListener("submit", addPrediction);
  $("log-filter").addEventListener("change", refreshData);
  $("export-history").addEventListener("click", exportHistory);
  $("import-history").addEventListener("click", () => $("import-file").click());
  $("import-file").addEventListener("change", importHistory);

  const initialView = location.hash.slice(1);
  showView(views.includes(initialView) ? initialView : "practice", false, false);
  renderPractice();
})();
