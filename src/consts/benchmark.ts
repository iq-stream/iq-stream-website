import { SITE_NAME } from './site';

// Results of IQ-Stream's benchmark on AWS, as published in the bench/README.md of its repository.

export const MERCURE = 'Mercure';
export const MERCURE_HISTORY = `${MERCURE} with history`;
export const REVERB = 'Laravel Reverb';
export const REVERB_SHORT = 'Reverb';
export const SOKETI = 'Soketi';
export const COMPETITORS = [MERCURE, REVERB, SOKETI];

/**
 * Where the results were measured: each server alone on the same one-vCPU VM, with the same memory limit, answering
 * plain HTTP itself, and the load generator on another VM in the same zone.
 */
export const SETUP = {
  cloud: 'AWS',
  region: 'eu-central-1',
  processor: 'Graviton4',
  server: { instance: 'c8g.medium', memoryGib: 2, memoryLimitMib: 1_500 },
  /** The most of its CPU the load generator used, in percent. */
  loadGenerator: { instance: 'c8g.4xlarge', vcpus: 16, maxCpuPct: 20 },
  /** IQ-Stream's batching, as in production: a browser's events may wait this long to leave together. */
  flushIntervalMs: 50,
  measured: '9 December 2026',
  /** Each level ran once, for this long. */
  levelSeconds: 30,
  versions: { iq: '1.0.0', mercure: '1.1.6', reverb: '1.15.0', soketi: '1.6' },
};

/** One simulated agent run, as streamed in every test. */
export const RUN = {
  protocol: 'AG-UI',
  events: 429,
  seconds: 10,
  toolPauseSeconds: 1.5,
  toolResultKb: 8,
  disconnects: 'one browser in ten',
};

/** A level holds when at least this share of the events arrives, with a p99 latency of this at most. */
export const HOLD = { deliveredPct: 99, p99Ms: 250 };

/** A server's levels stopped at the first that clearly fell behind: under this share, or a p99 latency over this. */
export const STOP = { deliveredPct: 95, p99Ms: 1_000 };

/** Below this delivery rate the backlog blurs reconnect losses, so they are not reported. */
export const DELIVERY_THRESHOLD = 90;

export type Competitor = 'soketi' | 'mercure' | 'reverb' | 'mercureHistory';
export type ServerKey = 'iq' | Competitor;

/** In the order the tables list them: by what they hold. */
export const COMPETITOR_KEYS: Competitor[] = ['soketi', 'mercure', 'reverb', 'mercureHistory'];
export const SERVER_KEYS: ServerKey[] = ['iq', ...COMPETITOR_KEYS];

/** As the tables name them. */
export const SERVERS: Record<ServerKey, string> = {
  iq: SITE_NAME,
  soketi: SOKETI,
  mercure: MERCURE,
  reverb: REVERB,
  mercureHistory: `${MERCURE_HISTORY} (Bolt)`,
};

/** Servers that resume a browser that reconnects, with what it missed. */
export const REPLAY: Record<ServerKey, boolean> = {
  iq: true,
  soketi: false,
  mercure: false,
  reverb: false,
  mercureHistory: true,
};

export interface Measure {
  /** Share of the offered events that reached the browsers, in percent. */
  delivered: number;
  /** Share of the offered events reconnecting browsers never received. Not reported below DELIVERY_THRESHOLD. */
  missedPct?: number;
  eventsPerSecond: number;
  /** The server's CPU time as a share of the vCPU. */
  cpuPct: number;
  cpuPerEventUs: number;
  /** The most the server held during the level. */
  peakMemoryMib: number;
  p50Ms: number;
  p99Ms: number;
}

/** One of the benchmark's levels, with the servers that ran at it: each one's stopped at the first it fell behind at. */
export interface Level {
  runs: number;
  offeredEventsPerSecond: number;
  results: Partial<Record<ServerKey, Measure>>;
}

/** On a c8g.medium, every server over plain HTTP. */
export const LEVELS: Level[] = [
  {
    runs: 100,
    offeredEventsPerSecond: 4_273,
    results: {
      iq: { delivered: 99.95, missedPct: 0, eventsPerSecond: 4_271, cpuPct: 3, cpuPerEventUs: 6.5, peakMemoryMib: 17, p50Ms: 26, p99Ms: 51 },
      soketi: { delivered: 99.11, missedPct: 0.84, eventsPerSecond: 4_235, cpuPct: 29, cpuPerEventUs: 68, peakMemoryMib: 86, p50Ms: 0.4, p99Ms: 1.2 },
      mercure: { delivered: 98.92, missedPct: 1.01, eventsPerSecond: 4_227, cpuPct: 42, cpuPerEventUs: 100, peakMemoryMib: 39, p50Ms: 0.2, p99Ms: 2.1 },
      reverb: { delivered: 96.89, missedPct: 0.91, eventsPerSecond: 4_140, cpuPct: 99, cpuPerEventUs: 238, peakMemoryMib: 60, p50Ms: 73, p99Ms: 443 },
      mercureHistory: { delivered: 11, eventsPerSecond: 490, cpuPct: 10, cpuPerEventUs: 201, peakMemoryMib: 33, p50Ms: 16_900, p99Ms: 31_300 },
    },
  },
  {
    runs: 300,
    offeredEventsPerSecond: 12_819,
    results: {
      iq: { delivered: 99.86, missedPct: 0, eventsPerSecond: 12_801, cpuPct: 8, cpuPerEventUs: 6.4, peakMemoryMib: 44, p50Ms: 26, p99Ms: 51 },
      soketi: { delivered: 98.69, missedPct: 0.99, eventsPerSecond: 12_651, cpuPct: 92, cpuPerEventUs: 73, peakMemoryMib: 71, p50Ms: 1.1, p99Ms: 46 },
      mercure: { delivered: 79, eventsPerSecond: 10_141, cpuPct: 99, cpuPerEventUs: 97, peakMemoryMib: 67, p50Ms: 939, p99Ms: 4_200 },
      reverb: { delivered: 32, eventsPerSecond: 4_095, cpuPct: 99, cpuPerEventUs: 243, peakMemoryMib: 61, p50Ms: 7_100, p99Ms: 20_200 },
    },
  },
  {
    runs: 600,
    offeredEventsPerSecond: 25_637,
    results: {
      iq: { delivered: 100, missedPct: 0, eventsPerSecond: 25_643, cpuPct: 17, cpuPerEventUs: 6.6, peakMemoryMib: 86, p50Ms: 26, p99Ms: 51 },
      soketi: { delivered: 49, eventsPerSecond: 12_634, cpuPct: 99, cpuPerEventUs: 78, peakMemoryMib: 81, p50Ms: 3_400, p99Ms: 9_900 },
    },
  },
  {
    runs: 1_000,
    offeredEventsPerSecond: 42_729,
    results: {
      iq: { delivered: 99.98, missedPct: 0, eventsPerSecond: 42_721, cpuPct: 30, cpuPerEventUs: 7.0, peakMemoryMib: 142, p50Ms: 26, p99Ms: 51 },
    },
  },
  {
    runs: 2_000,
    offeredEventsPerSecond: 85_458,
    results: {
      iq: { delivered: 99.98, missedPct: 0, eventsPerSecond: 85_438, cpuPct: 63, cpuPerEventUs: 7.4, peakMemoryMib: 280, p50Ms: 26, p99Ms: 51 },
    },
  },
  {
    runs: 2_500,
    offeredEventsPerSecond: 106_823,
    results: {
      iq: { delivered: 100, missedPct: 0, eventsPerSecond: 106_832, cpuPct: 81, cpuPerEventUs: 7.6, peakMemoryMib: 352, p50Ms: 26, p99Ms: 51 },
    },
  },
  {
    runs: 3_000,
    offeredEventsPerSecond: 128_187,
    results: {
      iq: { delivered: 99.67, missedPct: 0, eventsPerSecond: 127_769, cpuPct: 97, cpuPerEventUs: 7.6, peakMemoryMib: 424, p50Ms: 37, p99Ms: 79 },
    },
  },
  {
    runs: 3_500,
    offeredEventsPerSecond: 149_552,
    results: {
      iq: { delivered: 99.14, missedPct: 0, eventsPerSecond: 148_272, cpuPct: 96, cpuPerEventUs: 6.5, peakMemoryMib: 492, p50Ms: 59, p99Ms: 113 },
    },
  },
];

/**
 * Events a browser missed while it reconnected count as arrived: they say what a server keeps, not whether it keeps
 * up.
 */
export const holds = ({ delivered, missedPct = 0, p99Ms }: Measure) =>
  delivered + missedPct >= HOLD.deliveredPct && p99Ms <= HOLD.p99Ms;

/** What a server measured at one level. */
export type Ran = Measure & Pick<Level, 'runs' | 'offeredEventsPerSecond'>;

/** The levels a server ran at, lightest first. */
export const levelsOf = (key: ServerKey): Ran[] =>
  LEVELS.flatMap(({ runs, offeredEventsPerSecond, results }) => {
    const measure = results[key];
    return measure ? [{ runs, offeredEventsPerSecond, ...measure }] : [];
  });

const range = (values: number[]) => ({ min: Math.min(...values), max: Math.max(...values) });

export interface Summary {
  key: ServerKey;
  /** The highest level it held, or the lowest of the benchmark when it held none. */
  runs: number;
  /** It held no level, so its limit is under `runs`. */
  under: boolean;
  /** The first level that did not hold: none for a server that held every one it ran. */
  behind?: Ran;
  /** The most it delivered at any level, held or not. */
  eventsPerSecond: number;
  /** Across the levels it ran. */
  cpuPerEventUs: { min: number; max: number };
  /** Its highest CPU per event at the levels it held: what to size it by. None for a server that held no level. */
  heldCpuPerEventUs?: number;
}

function summarize(key: ServerKey): Summary {
  const ran = levelsOf(key);
  const held = ran.filter(holds);
  return {
    key,
    runs: held.at(-1)?.runs ?? ran[0].runs,
    under: held.length === 0,
    behind: ran.find((level) => !holds(level)),
    eventsPerSecond: Math.max(...ran.map(({ eventsPerSecond }) => eventsPerSecond)),
    cpuPerEventUs: range(ran.map(({ cpuPerEventUs }) => cpuPerEventUs)),
    heldCpuPerEventUs: held.length ? Math.max(...held.map(({ cpuPerEventUs }) => cpuPerEventUs)) : undefined,
  };
}

/** Every server, IQ-Stream first. */
export const SUMMARY: Summary[] = SERVER_KEYS.map(summarize);

export const summaryOf = (key: ServerKey) => SUMMARY.find((summary) => summary.key === key)!;

const iq = summaryOf('iq');
const iqLevels = levelsOf('iq');

/** IQ-Stream held every level it ran: the figures the pages lead with are those of the highest. */
export const IQ = {
  runs: iq.runs,
  /** What it measured at that level. */
  held: iqLevels.find(({ runs }) => runs === iq.runs)!,
  levels: iqLevels.length,
  peakEventsPerSecond: iq.eventsPerSecond,
  cpuPerEventUs: iq.cpuPerEventUs,
  /** Memory each concurrent run took, its events included. */
  memoryPerRunKib: 144,
  /** Browsers that reconnected to it, over all its levels and at the highest: none missed an event. */
  reconnected: 3_859,
  reconnectedAtMost: 1_051,
};

export const LOST_ON_RECONNECT = 0;

/** Events of one run each reconnecting browser lost, with a server that keeps nothing. */
export const LOST_WITHOUT_REPLAY = 50;

/** 3.62 → 3.6, 13.77 → 14: one decimal under ten, as the benchmark states them. */
const multiple = (ratio: number) => (ratio < 10 ? Math.round(ratio * 10) / 10 : Math.round(ratio));

/** The broadcasting servers in their fastest setup, fastest first: Mercure with history aside. */
export const BROADCASTERS = ['soketi', 'mercure', 'reverb'] as const;
type Broadcaster = (typeof BROADCASTERS)[number];

/** The most events per second IQ-Stream delivered, as a multiple of the most each broadcasting server did. */
export const MULTIPLE = Object.fromEntries(
  BROADCASTERS.map((key) => [key, multiple(IQ.peakEventsPerSecond / summaryOf(key).eventsPerSecond)]),
) as Record<Broadcaster, number>;

/** IQ-Stream's throughput as a multiple of broadcasting servers', from the fastest to the slowest. */
export const THROUGHPUT_MULTIPLE = range(BROADCASTERS.map((key) => MULTIPLE[key]));

const fastest = BROADCASTERS.reduce((a, b) => (summaryOf(b).eventsPerSecond > summaryOf(a).eventsPerSecond ? b : a));

/** The broadcasting server that delivered the most. */
export const FASTEST = { ...summaryOf(fastest), name: SERVERS[fastest], multiple: MULTIPLE[fastest] };

/** Events per second one agent run streams: its events over about RUN.seconds. */
export const EVENTS_PER_RUN = LEVELS[0].offeredEventsPerSecond / LEVELS[0].runs;

/** 3,470 → 3,500, 237 → 240, 96.9 → 97: two significant figures. */
const twoFigures = (value: number) => Number(value.toPrecision(2));

export interface Capacity {
  key: ServerKey;
  /** Concurrent agent runs it streams with its vCPU in full use. */
  runs: number;
  /** The level it delivered the most events per second at, which `runs` counts in agent runs. */
  peak: Ran;
}

/**
 * Concurrent agent runs each server streams with its vCPU in full use: the most events per second it delivered, in runs
 * of EVENTS_PER_RUN. IQ-Stream first, then the broadcasting servers, fastest first. Each of those fell behind at a
 * heavier level; IQ-Stream's is the heaviest the benchmark ran.
 */
export const CAPACITY: Capacity[] = (['iq', ...BROADCASTERS] as const).map((key) => {
  const peak = levelsOf(key).reduce((a, b) => (b.eventsPerSecond > a.eventsPerSecond ? b : a));
  return { key, runs: twoFigures(peak.eventsPerSecond / EVENTS_PER_RUN), peak };
});

/**
 * IQ-Stream gzips every stream out of the box, and a stream of AG-UI events leaves the server at about this share of
 * its size, in percent, as measured for IQ-Stream 1.1. None of the broadcasting servers compresses by default.
 */
export const GZIP_SHARE_PCT = 15;

/** The egress that saves, in percent: 85. */
export const GZIP_SAVING_PCT = 100 - GZIP_SHARE_PCT;

/** Times less CPU per event than broadcasting servers, against the most IQ-Stream spent on one. */
export const CPU_ADVANTAGE = {
  min: multiple(Math.min(...BROADCASTERS.map((key) => summaryOf(key).cpuPerEventUs.min)) / IQ.cpuPerEventUs.max),
  max: multiple(Math.max(...BROADCASTERS.map((key) => summaryOf(key).cpuPerEventUs.max)) / IQ.cpuPerEventUs.max),
};

/** Mercure with history ran one level, the lightest, and fell behind at it. */
export const MERCURE_HISTORY_LEVEL = levelsOf('mercureHistory')[0];
