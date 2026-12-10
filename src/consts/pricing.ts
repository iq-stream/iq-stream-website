// The pricing page's plans and usage prices. The page is static: the amounts are written here, by the
// lookup keys of the cloud app's Stripe catalog, so a price changed in Stripe changes here too. The
// limits and prepaid quotas are the plans' rows in the cloud app's database.

/** EUR cents before VAT, by lookup key. */
const CENTS = {
  hobby_monthly: 700,
  team_monthly: 7_500,
  business_monthly: 23_500,
  hobby_streams_usage: 9,
  team_streams_usage: 8,
  business_streams_usage: 7,
  egress_usage: 13,
} as const;

/** What each of one app's streams may carry, whatever it pays. */
export interface Limits {
  subscribersPerStream: number;
  eventKiB: number;
  /** The longest a stream lasts. */
  streamMinutes: number;
  /** The most memory one stream's events take on the server. */
  streamMiB: number;
}

/**
 * A paid plan: one app's limits, the streams and egress its monthly price prepays, and what a stream above
 * them costs. No plan caps how many streams run at once: each one above the prepaid ones is billed.
 */
export interface Plan extends Limits {
  name: string;
  /** EUR cents a month, per app. */
  cents: number;
  prepaidStreams: number;
  prepaidEgressGb: number;
  /** EUR cents for each concurrent stream above the prepaid ones, at the month's peak. */
  extraStreamCents: number;
}

export const HOBBY: Plan = {
  name: 'Hobby',
  cents: CENTS.hobby_monthly,
  extraStreamCents: CENTS.hobby_streams_usage,
  prepaidStreams: 25,
  prepaidEgressGb: 50,
  subscribersPerStream: 2,
  eventKiB: 32,
  streamMinutes: 60,
  streamMiB: 50,
};

export const TEAM: Plan = {
  name: 'Team',
  cents: CENTS.team_monthly,
  extraStreamCents: CENTS.team_streams_usage,
  prepaidStreams: 500,
  prepaidEgressGb: 500,
  subscribersPerStream: 3,
  eventKiB: 64,
  streamMinutes: 180,
  streamMiB: 50,
};

export const BUSINESS: Plan = {
  name: 'Business',
  cents: CENTS.business_monthly,
  extraStreamCents: CENTS.business_streams_usage,
  prepaidStreams: 2_500,
  prepaidEgressGb: 1_000,
  subscribersPerStream: 5,
  eventKiB: 128,
  streamMinutes: 360,
  streamMiB: 50,
};

export const PLANS: Plan[] = [HOBBY, TEAM, BUSINESS];

/**
 * One app per team, its development environment, never billed. Unlike the paid plans it has a maximum of
 * streams at once, and past its egress it pauses until the 1st of the month.
 */
export const FREE_APP: Limits & { maxStreams: number; egressGb: number } = {
  maxStreams: 5,
  subscribersPerStream: 2,
  eventKiB: 32,
  streamMinutes: 5,
  streamMiB: 10,
  egressGb: 5,
};

/** EUR cents for each GB of egress above the prepaid ones, the month's total rounded up to the whole GB, the same on every plan. */
export const EXTRA_GB_CENTS = CENTS.egress_usage;

export interface Month {
  extraStreams: number;
  extraGb: number;
  /** EUR cents: the plan, the extra streams and the extra egress. */
  cents: number;
}

/**
 * What an app's month costs, as the cloud app bills it: the plan's price, each stream of the peak
 * above the prepaid ones, and each whole GB above the prepaid ones.
 */
export function monthOf(plan: Plan, peakStreams: number, egressGb: number): Month {
  const extraStreams = Math.max(0, peakStreams - plan.prepaidStreams);
  const extraGb = Math.max(0, Math.ceil(egressGb) - plan.prepaidEgressGb);

  return { extraStreams, extraGb, cents: plan.cents + extraStreams * plan.extraStreamCents + extraGb * EXTRA_GB_CENTS };
}

/** An agent's answers streamed to many people at once, one message per token. */
export const AGENT_BURST = { streams: 500, tokensPerSecond: 70, seconds: 120 };

export const BURST_MESSAGES = AGENT_BURST.streams * AGENT_BURST.tokensPerSecond * AGENT_BURST.seconds;

/** A message cap of a service built for chat and notifications, read off its pricing page. */
export const MESSAGE_CAP = {
  service: 'Pusher Channels',
  plan: 'Pro',
  messagesPerDay: 4_000_000,
  url: 'https://pusher.com/channels/pricing/',
};
