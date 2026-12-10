import type { APIRoute } from 'astro';
import { COMPETITORS, FASTEST, HOLD, IQ, LOST_ON_RECONNECT, SETUP, THROUGHPUT_MULTIPLE } from '../consts/benchmark';
import { BUSINESS, HOBBY } from '../consts/pricing';
import { ARCHITECTURES, FRONTEND_PROTOCOLS, LANGUAGES, LIBRARIES } from '../consts/product';
import { ARTICLE, CONTACT, GET_STARTED, NAV, PAGES, SITE_NAME, SITE_SUMMARY } from '../consts/site';
import { getPosts, postPath } from '../utils/blog';
import { formatCents, formatNumber, listAnd, listOr } from '../utils/format';

// /llms.txt, as proposed at llmstxt.org: a Markdown summary of the site for language models.

const about: Record<string, string> = {
  [PAGES.home]: `What ${SITE_NAME} is, why agent streaming is not event broadcasting, how stream replay works, and how to integrate it.`,
  [PAGES.performance]: `Benchmark against ${listAnd(COMPETITORS)}: throughput, latency, scaling, memory and replay.`,
  [PAGES.cloud]: 'Offering LLM streaming as a managed, multi-tenant service, with a sizing and cost example.',
  [PAGES.pricing]:
    `A plan per app from ${formatCents(HOBBY.cents)} a month, priced by peak concurrent streams and egress, with no cap on messages.`,
  [PAGES.blog]: `Articles on streaming AI agent answers to the browser: ${SITE_NAME} releases, guides and benchmarks.`,
};

export const GET: APIRoute = async ({ site }) => {
  const url = (path: string) => new URL(path, site).href;
  const posts = await getPosts();

  const body = `# ${SITE_NAME}

> ${SITE_SUMMARY}

- Why a server of its own: event broadcasting servers (such as Pusher, ${listAnd(COMPETITORS)}) send small, occasional events from one publisher to many subscribers, and forget them once delivered. An AI agent sends a dense, continuous flow of tokens to one subscriber, for minutes, as a stream with a beginning and an end, where a missed event is a hole in a sentence. Put agent traffic through a broadcasting server and it runs out of CPU, answers freeze and then land in bursts, large tool results hit event-size caps, and a dropped connection loses the middle of the answer. ${SITE_NAME} was built for the agent's shape.
- Publish: your backend, typically a queue worker running the agent, sends each chunk of model output as it arrives, over one HTTP request per answer, one JSON line per event, from any language: ${listAnd(LANGUAGES)}, or anything that speaks HTTP.
- Subscribe: browsers read the stream with the built-in EventSource, with no SDK. ${SITE_NAME} relays events exactly as sent, so it works with ${listOr([...FRONTEND_PROTOCOLS, 'your own format'])}. A browser can connect before or after the backend starts publishing and still gets every event from the first one. Events of up to ${BUSINESS.eventKiB} KiB, depending on the plan, arrive whole and in order.
- Replay: ${SITE_NAME} keeps each answer in memory while it is being written and drops it when it ends, so the app's database stays the source of truth. A browser that reconnects resumes from the exact event it missed; one that comes back after the end is told so at once. ${LOST_ON_RECONNECT} events were lost on reconnect in the benchmark.
- Capacity: one process with a worker thread per CPU, with no router, broker or Redis between them. On one ${SETUP.cloud} ${SETUP.processor} vCPU, over plain HTTP, it held ${formatNumber(IQ.runs)} concurrent agent streams (at least ${HOLD.deliveredPct}% of events delivered, p99 latency of ${HOLD.p99Ms} ms at most), delivered ${formatNumber(IQ.peakEventsPerSecond)} events per second, and spent ${IQ.cpuPerEventUs.min} to ${IQ.cpuPerEventUs.max} µs of CPU per event.
- Compared: ${THROUGHPUT_MULTIPLE.min} to ${THROUGHPUT_MULTIPLE.max}× the throughput of event broadcasting servers (${listAnd(COMPETITORS)}) on the same vCPU, and ${FASTEST.multiple}× the fastest, ${FASTEST.name}. Every server answered plain HTTP itself, with no TLS and no proxy in front, so no figure includes the cost of TLS.
- Multi-tenant: separate credentials, limits and live counters for every app on the same servers.
- One Docker image for ${listAnd(ARCHITECTURES)}. No database, no Redis, no disk and no message broker.

## Pages

${NAV.map(({ href, label }) => `- [${label}](${url(href)}): ${about[href]}`).join('\n')}

## Blog

${posts.map((post) => `- [${post.data.title}](${url(postPath(post))}): ${post.data.description}`).join('\n')}

## Further reading

- [${ARTICLE.title}](${ARTICLE.href}): Why AI agent streaming needs different infrastructure from event broadcasting.

## Official libraries

${LIBRARIES.map(({ name, href, install, text, frameworks }) => `- [${name}](${href}): ${text} ${frameworks.label} ${listAnd(frameworks.items.map(({ label, href }) => `[${label}](${href})`))}. Install with \`${install}\`.`).join('\n')}

## Get started

- [${GET_STARTED.label}](${GET_STARTED.href}): Create a free account on the ${SITE_NAME} cloud console.

## Contact

- [${CONTACT.label}](${CONTACT.href}): Ask about running ${SITE_NAME}, or about running the benchmark on your own infrastructure.
`;

  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
