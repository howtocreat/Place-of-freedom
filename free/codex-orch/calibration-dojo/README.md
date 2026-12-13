# Calibration Dojo

Calibration Dojo is a private, offline forecasting practice app. It has 60 questions across six categories and a log for your own real-world predictions.

## Launch

Double-click [index.html](index.html) in Microsoft Edge or Google Chrome. Keep the stylesheet and `src` directory next to it. The app uses classic JavaScript and system fonts. It needs no server, installation, account, or internet connection. The optional reference links revealed after each answer open their source websites.

## Practice and review

- **Binary probability.** Give a statement a 1–99% chance of being true. The live preview shows the loss for either outcome. Submit to reveal the answer, explanation, and reference.
- **80% confidence interval.** Enter a lower and an upper estimate in the displayed unit. Aim for roughly a 10% chance in either tail. An answer on a bound counts as a hit.
- **Sessions.** Practice up to ten questions at a time. The category filter narrows the question pool. A new session favors questions you have practiced less often. Submitted answers stay in your history, including repeats. The current session resets when the page reloads. Use `[` and `]` to change binary confidence by five percentage points, `Enter` to submit, and `N` to advance or skip. Use `1`, `2`, and `3` to switch between Practice, Audit, and Prediction Log.
- **Prediction Log.** Enter a falsifiable statement, a probability, a due date, and a category. Resolve it as True or False when you learn the outcome. Open predictions stay out of the audit until resolved.
- **Backup.** Export JSON to save both practice results and personal predictions. Import merges histories by record ID and rejects conflicting records. Browser storage is specific to the browser and local file location. If storage is blocked or full, the app keeps the current tab usable with temporary storage and displays a notice. Export before closing that tab or moving the file.

## How scores work

For probability `p` of a True outcome and observed outcome `y` in {0, 1}, the Brier score is `(p − y)²`. Log loss is `−ln(p)` for True and `−ln(1 − p)` for False. Log-loss inputs are clipped inside (0, 1) for finite endpoint scores. Lower scores are better for both rules.

The reliability diagram groups binary forecasts into ten 10-percentage-point bins. The horizontal position is each bin’s mean forecast, the vertical position is its observed True frequency, and dot area is proportional to the bin count. In the Murphy decomposition, reliability measures weighted squared calibration error, resolution measures weighted squared variation from the overall True rate, and uncertainty is `base rate × (1 − base rate)`. Reliability − resolution + uncertainty gives the grouped Brier score. The within-bin adjustment is the raw score minus the grouped score.

Confidence bias is average confidence in the more likely outcome minus its observed accuracy, with a 50% forecast contributing 50% to both quantities. Positive values indicate overconfidence. Temperature scaling fits `sigmoid(logit(p) / T)` by minimizing binary log loss over `0.05 ≤ T ≤ 20`. The audit uses at least five resolved binary forecasts for the fit. Its adjustment is estimated on the displayed history and can be unstable in small samples.

For an 80% interval, the score is its width plus ten times the distance of a missed answer from the nearer bound. Lower scores are better within the same unit. Coverage is the share of answers inside the submitted bounds and is comparable across questions with different units.

## Verify

From this directory, run `py -3.13 verify.py` on Windows, or `python3.13 verify.py` wherever Python 3.13 is available. The verifier uses Node.js on PATH. On Windows it can also use the runtime bundled with VS Code when `code.cmd` is on PATH. Use `--node PATH` to select a runtime explicitly. No third-party Python or JavaScript packages are required. The verifier checks local asset links, classic-script loading, the question schema and coverage, and runs the JavaScript scoring and storage tests.

Verified on Windows with Python 3.13.14 and Node.js 24.22.3. Microsoft Edge 158 was exercised headlessly via the real file entry point with the network disabled. The run covered both practice modes, category filters, keyboard controls, the audit charts and sliders, prediction resolution, JSON download and import, history after reload, and narrow layouts. Chrome was not tested separately.
