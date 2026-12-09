import { COMPETITOR_KEYS, FASTEST, IQ, LEVELS, RUN, holds } from './benchmark';

/** Concurrent agent runs IQ-Stream serves on one vCPU. */
export const RUNS_ON_ONE_VCPU = IQ.runs;

/** The first of the benchmark's levels at which no broadcasting server kept up: each had stopped, or fell behind. */
export const GENERAL_PURPOSE_LIMIT = LEVELS.find(({ results }) =>
  COMPETITOR_KEYS.every((key) => {
    const measure = results[key];
    return !measure || !holds(measure);
  }),
)!.runs;

/** Example plans, as limits on concurrent answers per app. */
export const PLANS = [
  { name: 'Starter app', concurrentAnswers: 50 },
  { name: 'Enterprise app', concurrentAnswers: 5_000 },
];

// Sizing example: an AI product with this many agent runs streaming at once.
const CONCURRENT_RUNS = 5_000;
const UTILIZATION_PCT = 70;
const VCPU_MONTHLY_PRICE = 30;

const eventsPerSecond = Math.floor((CONCURRENT_RUNS * RUN.events) / RUN.seconds / 1_000) * 1_000;

function size(cpuPerEventUs: number, runsHeld: number) {
  const busyCpus = (eventsPerSecond * cpuPerEventUs) / 1_000_000;
  const vCpus = Math.round(busyCpus / (UTILIZATION_PCT / 100));
  return { cpuPerEventUs, runsHeld, busyCpus, vCpus, monthlyCost: vCpus * VCPU_MONTHLY_PRICE };
}

// Each server by its highest CPU per event at the levels it held, on the same vCPU: IQ-Stream against the fastest
// broadcasting server tested.
export const SIZING = {
  concurrentRuns: CONCURRENT_RUNS,
  utilizationPct: UTILIZATION_PCT,
  vCpuMonthlyPrice: VCPU_MONTHLY_PRICE,
  eventsPerRunPerSecond: Math.round(RUN.events / RUN.seconds),
  eventsPerSecond,
  iq: size(IQ.cpuPerEventUs.max, IQ.runs),
  generalPurpose: size(FASTEST.heldCpuPerEventUs!, FASTEST.runs),
};
