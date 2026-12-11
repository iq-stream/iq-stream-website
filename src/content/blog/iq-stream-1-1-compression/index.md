---
title: 'IQ-Stream 1.1: Compressing AI Agent Streams to Cut Your Egress Bill'
description: 'IQ-Stream 1.1 compresses every event stream with gzip: AG-UI token events leave the server at about 15% of their size, with about one kilobyte of memory per browser and no change to your code.'
date: 2026-12-10
author: 'Valerio Barbera'
cover: ./cover.png
coverAlt: 'Only what’s new leaves the server. A 4,000-token answer: 431 KB as plain text, 70 KB with gzip.'
---

IQ-Stream 1.1.0 is on GitHub: [github.com/iq-stream/iq-stream](https://github.com/iq-stream/iq-stream). It brings one new feature, and it's the kind you'll never see in your code. The events your agents stream now travel to the browser compressed with gzip. A stream of AG-UI events leaves the server at about 15% of its size, every browser already knows how to unpack it, and the server needs only one kilobyte of memory per connected browser to do it.

If you read the 1.0 announcement, you may remember the section about costs. Running IQ-Stream on the same private network as your workers removes the first trip of every token, from your backend to the streaming server. The second trip, from the server to your user's browser, can't be removed. It's the whole point of streaming. With 1.1 it can at least be a lot lighter.

I'll start from the basics again, because many of you are building your first agent right now, and the cost of streaming isn't obvious until the invoice arrives. Then we'll look at what the real-time servers you probably use today do with compression, how IQ-Stream does it without eating your memory, and how to check that it's working in a couple of minutes.

## The traffic you can't avoid: egress

Cloud providers charge for the data that leaves their network toward the internet. It's called egress. On AWS, for example, it costs $0.09 per GB for the first 10 TB of each month in the US regions, while the data coming in is usually free.

An agent's answer has to reach a browser, and browsers live on the internet, so every byte you stream to a user is egress by definition. No configuration and no architecture can remove it. If you run the streaming server in your own cloud account, it shows up on your bill as data transfer. If you use a managed service, the provider pays it to its own cloud and passes it on to you in the price of the plan. Either way, every byte gets paid, and you're the one paying.

And an agent produces a lot of bytes. A large language model (LLM) writes its answer in tokens, small pieces of text roughly the size of a word, and each token usually travels to the browser as its own event, wrapped in a format your front end understands. With AG-UI, the open protocol many agent interfaces use, a single token looks like this on the wire:

```text
id: 41
data: {"type":"TEXT_MESSAGE_CONTENT","messageId":"msg_01HZX4K9Q2V7T3N8B5R6W1Y0PA","delta":" browser"}
```

That's about a hundred bytes to carry eight characters of text. A 4,000-token answer becomes about 430 KB. Now take a product with 10,000 active users who get ten answers a day each. That's three million answers a month, about 1.3 TB leaving your cloud, roughly $116 on AWS only for the text of the answers, before tool results and reasoning add their share. It's probably not the largest line on your invoice, but it grows with every user and every word your agents write, and agents keep getting more talkative.

## Why agent streams compress so well

Look at the event above again, then at the one that follows it:

```text
id: 42
data: {"type":"TEXT_MESSAGE_CONTENT","messageId":"msg_01HZX4K9Q2V7T3N8B5R6W1Y0PA","delta":" reconnects"}
```

Almost everything is the same. The keys, the event type, the message ID: only the number and a few characters of text change.

Gzip, the compression format every browser already supports, is made for exactly this. It reads the text it's about to send, and every time it finds a piece it sent recently, it replaces it with a short reference, something like "the 80 bytes you got 100 bytes ago". It works like ordering coffee at the same bar in Naples every morning: the first time you explain exactly how you want it, and from then on *'o solito*, the usual, is enough.

So the more a stream repeats itself, the more it shrinks. In our measurements, a stream of AG-UI token events leaves IQ-Stream at about 15% of its size. Tokens published as bare text, with no envelope around them, have much less to repeat and leave at about 75%. If you also turn on batching with `FLUSH_INTERVAL_MS=50`, so that tokens arriving close together leave the server in one write, those numbers drop to about 11% and 50%, because events compressed together find more to share.

There's a detail in these numbers worth stopping on. Our 4,000-token answer weighs about 430 KB in AG-UI and about 86 KB as bare text, five times less. Once compressed, both end up around 65 KB. With compression on, the richer event format that lets your interface show tool calls, reasoning, and state costs you almost nothing more on the wire than plain text.

Back to our product with three million answers a month: the 1.3 TB become about 200 GB, and the $116 become less than $20.

## What the servers you use today do with compression

Before writing a line of this feature, I checked what the real-time servers PHP developers usually pick for streaming do with compression. The short answer is that none of them compresses out of the box. Mercure can, but ships with it off, and its own documentation advises caution. Laravel Reverb and Soketi don't compress at all.

**Mercure.** Mercure runs on Caddy, and Caddy can compress responses, event streams included, with its `encode` directive. The [Mercure documentation](https://mercure.rocks/docs/hub/config) has a section on compressing the event stream, which explains why the default configuration leaves it off and what you trade when you turn it on. Caddy keeps one compressor for every connected browser, for as long as that browser stays connected, and each one takes "about 1 MiB with gzip and a few MiB with zstd" at Caddy's default settings. [FrankenPHP](https://frankenphp.dev/docs/mercure), the PHP application server from the same author, goes further: when you enable compression for your site, it tells you to leave the hub out of it.

```caddyfile
@compressible not path /.well-known/mercure
encode @compressible zstd br gzip
```

Do the math for 10,000 browsers connected at the same time: about 10 GB of memory only to compress their streams.

**Laravel Reverb.** Reverb speaks WebSocket, a different protocol from Server-Sent Events, which has its own compression extension called permessage-deflate. Reverb doesn't offer it. There's no setting in its configuration, nothing about it in its connection code, no entry in its changelog, and I couldn't find an issue or a pull request asking for it.

**Soketi.** Soketi is built on uWebSockets.js, which can compress WebSocket messages when the server asks for it. Soketi's server code sets timeouts and size limits for its connections, but it never turns compression on.

| Server | Compresses the stream | On by default | Memory per browser |
|---|---|---|---|
| Mercure | Yes, through Caddy's `encode` | No | About 1 MiB with gzip, a few MiB with zstd |
| Laravel Reverb | No | n/a | n/a |
| Soketi | No | n/a | n/a |
| IQ-Stream 1.1 | Yes, gzip | Yes | About 1 KB |

This isn't carelessness on their side. For the traffic these tools were designed for, a notification here and a score update there, compression has little to work with, since a single small event has nothing before it to repeat. Compression starts paying off when one connection carries a long sequence of similar events, and that's exactly the traffic an agent produces.

## How IQ-Stream compresses with a kilobyte per browser

The memory problem comes from how gzip works on a stream. To replace a piece of text with a reference to something it sent before, the compressor has to remember what it sent. A gzip compressor keeps the last 32 KB of text, plus working tables several times that size, so a server that keeps one alive for every connection pays a few hundred kilobytes to a megabyte for each browser. That's where Mercure's megabyte per subscriber comes from.

IQ-Stream turns it around. Each worker thread of the server, one per CPU, has a single compressor that it shares with every browser it serves, and each browser keeps only the last kilobyte of text it was sent. When a new event is ready for a browser, the thread resets its compressor, shows it that browser's kilobyte as the starting point, and compresses the new event against it. Since an agent's event mostly repeats the ones right before it, a kilobyte is enough to find nearly all the repetition there is, and a token event leaves the server as the few bytes that are actually new.

Two more details make it work for streaming. Every write is flushed whole, so the browser can unpack a token the moment it arrives, instead of waiting for the compressor to fill a buffer. And all the writes of a connection, put end to end, form one ordinary gzip stream, the same thing a browser receives when it downloads a compressed web page, so there's nothing special to decode on the other side. The compression also happens outside the lock that protects the stream, so a worker publishing tokens never waits for a browser's events to be compressed.

The result: 10,000 connected browsers cost IQ-Stream about 10 MB of memory for compression, where Mercure would need about 10 GB. If you're curious about the code, it's all in [`src/stream/gzip.rs`](https://github.com/iq-stream/iq-stream/blob/main/src/stream/gzip.rs), and [`docs/architecture.md`](https://github.com/iq-stream/iq-stream/blob/main/docs/architecture.md) explains the design.

## What changes in your code: nothing

Browsers ask for compressed responses on every request they make, with the `Accept-Encoding` header, and `EventSource` is no exception. When IQ-Stream finds `gzip` in that header, it compresses the stream and says so in the response with `Content-Encoding: gzip`. The browser unpacks the events before `EventSource` or `fetch()` see them, so your `onmessage` handler receives exactly the same text it received before. A client that doesn't ask for gzip, like `curl` without options or a script in your backend, keeps receiving plain text.

Publishing doesn't change either. Your workers send events to IQ-Stream exactly as before, with the PHP, Python, or JavaScript client, or with a plain HTTP request. Compression happens only on the way out, toward the browser.

So upgrading means pulling the new image. If you followed the 1.0 quick start and run the `1` tag, your next pull already gets 1.1. Stop the old container with a grace period, so the answers in progress can finish:

```bash
docker pull ghcr.io/iq-stream/iq-stream:1
docker stop -t 35 iq-stream && docker rm iq-stream
docker run -d --name iq-stream --env-file .env -p 8080:8080 ghcr.io/iq-stream/iq-stream:1
```

If you prefer to receive only the patch releases of this version, pin the `1.1` tag instead. When the server starts, the `listening` line it writes to the log now includes `"compression":true`.

### Check it yourself

In the browser, open the developer tools, go to the Network tab, and click on the stream request. Among the response headers you'll find `content-encoding: gzip`.

From the terminal, start from the setup of the 1.0 quick start, with the `$STREAM` and `$SUB` variables already defined. Ask for gzip, and let curl unpack it for you:

```bash
curl -N -i --compressed "http://localhost:8080/$STREAM?token=$SUB"
```

The headers at the top of the response tell you the stream is compressed:

```text
HTTP/1.1 200 OK
content-type: text/event-stream; charset=utf-8
cache-control: no-cache, no-transform
content-encoding: gzip
```

To see how many bytes actually leave the server, open two subscribers on the same stream before publishing an answer. The first one asks for gzip and saves the bytes as they arrive, the second one receives plain text:

```bash
curl -sN -H 'Accept-Encoding: gzip' "http://localhost:8080/$STREAM?token=$SUB" > gzip.bin &
curl -sN "http://localhost:8080/$STREAM?token=$SUB" > plain.txt &
```

Publish an answer as you did in the quick start, then compare the two files:

```bash
ls -l gzip.bin plain.txt
```

With a 4,000-token AG-UI answer published one token at a time, as a model does, I got 431 KB of plain text and 70 KB of gzip. If you publish the whole answer in one request, as the quick start does, the events leave in bigger writes and compress even better than they would with a real model.

In production, the server's stats do this work for you. The `bytesOut` value of `/stats`, and the `iqstream_bytes_out_total` metric in Prometheus format, count the bytes after compression, exactly what leaves the server. Put them next to `iqstream_bytes_in_total`, what your workers published, and you get an idea of how much you're saving:

```promql
sum(rate(iqstream_bytes_out_total[1h])) / sum(rate(iqstream_bytes_in_total[1h]))
```

With one browser per answer, this is close to your compression ratio. It also counts the events replayed after a reconnection, the heartbeats, and the answers followed from two devices at once, so read it as an estimate.

One more thing if you keep a reverse proxy in front of the server. Streams carry `Cache-Control: no-transform`, which tells anything along the way not to unpack them and not to compress them again. If your proxy configuration removes the `Accept-Encoding` header before passing the request on, the server can't know the browser accepts gzip, and it sends plain text.

## What it costs, and when to turn it off

Compression isn't free: it moves part of the cost from your bandwidth to your CPU. In our measurements it adds between a quarter and a third more CPU per event, and about a sixth more with `FLUSH_INTERVAL_MS=50`, because events that leave together share one compression. If your interface can live with text appearing a few tokens at a time, at most 50 milliseconds later, the two settings work well together.

For most applications the trade is an easy one. Relaying an event costs IQ-Stream a few microseconds of CPU, so you spend a little more of a server you already pay for, and in exchange the line of your invoice that grows with every user becomes several times smaller.

If your situation is the opposite, for example your server runs on a provider that includes plenty of traffic in its price and CPU is what you're short of, you can turn compression off by adding one line to the server's `.env` file:

```dotenv
COMPRESSION=0
```

Every client then receives plain text, exactly as with 1.0.

## Frequently asked questions

### Does IQ-Stream compress Server-Sent Events?

Yes. Since version 1.1, IQ-Stream compresses every event stream with gzip for the clients that list `gzip` in their `Accept-Encoding` header, which every browser does automatically. Each event is flushed as soon as it's compressed, so tokens reach the browser as they're produced.

### Do I need to change my front end or my backend to use compression?

No. Browsers unpack the stream before `EventSource` or `fetch()` see it, so your code receives the same events as before. Your backend publishes exactly as before too, because compression only happens on the way to the browser.

### How much smaller does an AI agent stream get with gzip?

In our measurements, a stream of AG-UI token events leaves the server at about 15% of its size, and tokens sent as bare text at about 75%. With `FLUSH_INTERVAL_MS=50`, they drop to about 11% and 50%.

### How much memory does compression use in IQ-Stream?

About one kilobyte per connected browser, plus one compressor for each worker thread of the server. 10,000 connected browsers need about 10 MB.

### Do Mercure, Laravel Reverb, or Soketi compress their streams?

Not out of the box. Mercure can compress event streams through Caddy's `encode` directive, but leaves it off by default, and each compressed connection uses about 1 MiB of memory with gzip. Laravel Reverb has no compression option, and Soketi never enables the WebSocket compression of the library it's built on.

### Can I turn compression off?

Yes. Set `COMPRESSION=0` in the server's environment, and every client receives plain text.

## Wrapping up

Streaming an agent's answer means sending a long sequence of small, repetitive events to one browser. That's a bad shape for a bill and a very good shape for compression. With 1.1, IQ-Stream takes advantage of it by default, for every browser, without any change to your code, and without trading your memory for your bandwidth.

Pull the new image, open the Network tab, and look at the size of your streams. If your numbers are different from mine, or you find a case where compression gets in the way, open an issue on [GitHub](https://github.com/iq-stream/iq-stream). As always, I want to know.
