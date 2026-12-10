import { checkCoordinate } from './coordinate-check.js';

export * from './coordinate-check.js';

const REPORT_FLAGS = new Set(['report', 'detailed', 'detail', 'full', 'returnReport', 'asReport']);

function wantsReport(options, step) {
  if (step && typeof step === 'object') return true;
  if (options && typeof options === 'object') {
    for (const flag of REPORT_FLAGS) if (options[flag]) return true;
    if (options.mode === 'report' || options.format === 'report' || options.format === 'object') {
      return true;
    }
  }
  return false;
}

function reportConfig(options, step) {
  const config = options && typeof options === 'object' ? { ...options } : {};
  if (typeof step === 'number') config.amplitude = step;
  else if (step && typeof step === 'object') Object.assign(config, step);
  return config;
}

// Numeric central finite difference over the full dense batch loss. The step
// is the caller-supplied amplitude upper bound; the rate is computed from the
// coordinates actually reached. Normal calls return a number as before. When
// the target cannot be checked on both sides inside the bound, the structured
// checker reports status "unverifiable"; the numeric entry rejects with a
// RangeError instead of silently returning a false zero.
export function finiteDifference(input, target, options, step) {
  if (wantsReport(options, step)) {
    return checkCoordinate(input, target, reportConfig(options, step));
  }
  const report = checkCoordinate(input, target, step, options ?? {});
  if (!report.verified) {
    throw new RangeError(report.message);
  }
  return report.rate;
}
