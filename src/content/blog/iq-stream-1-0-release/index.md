---
title: 'IQ-Stream 1.0: Open Source Streaming Server for AI Agent Responses'
description: 'IQ-Stream 1.0 is on GitHub: a Rust server that streams AI agent answers from your backend to the browser over Server-Sent Events, and resumes exactly where a dropped connection stopped.'
date: 2026-12-01
author: 'Valerio Barbera'
cover: ./cover.png
coverAlt: 'IQ-Stream 1.0, agent streaming server, github.com/iq-stream/iq-stream'
---

IQ-Stream 1.0 is on GitHub, and from today you can run it on your own infrastructure: [github.com/iq-stream/iq-stream](https://github.com/iq-stream/iq-stream).

IQ-Stream is a server that does one job. It carries the answer of an AI agent from your application backend to your users' browsers while the model is still writing it, using Server-Sent Events, a standard every browser already supports. If the connection drops in the middle of an answer, the browser reconnects and continues from the exact event where it stopped, without missing or repeating anything. It's written in Rust, it ships as a single binary and as a Docker image, and your backend talks to it with HTTP/HTTPS, so it works with PHP, Python, JavaScript, or any other language.

It exists because of my experience building [Neuron AI](https://neuron-ai.dev). When I added the streaming architecture to the framework, I connected our agents to the real-time servers every PHP developer already knows, and I spent months tuning them to carry something they weren't designed for. I told the long version of that story on the Neuron AI blog, in [Event Broadcasting vs. AI Agent Streaming](https://www.neuron-ai.dev/blog/event-broadcasting-vs-ai-agent-streaming/). Here you'll find the short one. I'll start from the basics, because many of you are building your first agent right now and not all of this is obvious. Then we'll go from the first `docker run` to an agent streaming its answer into a web page.

IQ-Stream already has libraries for the most used agentic frameworks like LangChain, Mastra, LlamaIndex, Neuron AI, and others: https://iq-stream.dev/#frameworks

## Why an AI agent needs a server in the middle

A large language model (LLM) doesn't produce its answer all at once. It writes it in small pieces called tokens, roughly a word each, at something like 50 to 100 tokens per second. Streaming means sending every piece to the browser as soon as it's ready, so the user starts reading right away instead of staring at a spinner.

An agent is a program built around the model that can also do things. It reads a document, calls a tool that queries your database, waits for an external API, and only then writes the final answer. That can easily take a couple of minutes at least. The first thing everyone tries is running the agent inside the controller and writing the tokens into the HTTP response. It works for short answers. For long ones, the HTTP default timeout is a hard limit, or the idle timeout of your load balancer can cut the answer in half.

So the agent moves inside a background worker. This fixes the timeouts and creates a new problem. The worker has no browser attached. It produces tokens, and nobody is listening. You need a server in the middle, something the worker can send events to and the browser can stay connected to. The real question is: **"which kind of server?"**

![Where IQ-Stream sits: the browser reads the stream over SSE and HTTPS, while your backend publishes each token to it over HTTP inside your infrastructure.](./architecture.png)

## Broadcasting servers were built for different traffic

Most of us pick the one we already use for notifications: Pusher, Laravel Reverb, Soketi, or Mercure. They're good tools, and in development they work fine. The trouble is that they were designed for a different shape of traffic.

Think of an app that shows live football scores. When a team scores, your backend sends one small event, and the server delivers it to the ten thousand browsers following the match. This is called fan-out, one message reaching many receivers, and it's the reason a broadcasting server exists. An agent produces the opposite: dozens of events per second, for seconds or minutes, with tool results that can weigh tens of kilobytes, all going to a single browser, the one of the person who asked.

| | Event broadcasting | AI agent streaming |
|---|---|---|
| Who receives an event | Many browsers | One browser, rarely two |
| How often | Now and then | Dozens of times per second |
| Event size | Small and predictable | From a few bytes to tens of KB |
| A missed event | The next update replaces it | A hole in the middle of a sentence |

Push the right column through a tool designed for the left one, and its assumptions turn against you. Hosted services count messages, and a single answer of a few thousand tokens becomes thousands of messages, counted twice: once when your worker publishes them, and once when they're delivered. Self-hosted servers turn the same problem into CPU, because they spend a lot of work on every single event. That's irrelevant for occasional notifications, and it becomes the bottleneck at dozens of events per second for every user. Their limits also show up in the middle of a run: Pusher caps each event at 10 KB, so the first time a tool returns the content of a file, the event is rejected and the chat freezes halfway through a sentence.

![Broadcast servers are designed to fan-out a few events to a lot of subscribers.](./broadcasting.png)

## The part YOUR USERS notice first: Reconnection

Picture a user with two chats open. In the first one, the agent is writing a long report. The user switches to the second chat, and the browser closes the connection that was receiving the first answer. A minute later they come back. The agent is still working in its background job, but the page has no way to show what it wrote in the meantime. The same happens without any navigation: a laptop waking up, someone continuing the agent session on a phone.

Pusher, Reverb, Soketi, and Mercure with its in-memory transport keep no history, so the events sent while the browser was away are simply gone. The only way a broadcasting server can offer replay is to store every event of a channel for a retention period. That means keeping your users' conversations, and whatever your tools pulled out of your database, in a log you have to protect and explain in your privacy policy. It's also slow, because writing every event to disk costs much more than relaying it. In our benchmark, Mercure with its history enabled delivered 490 events per second, when the test was asking for about 4,300: https://iq-stream.dev/performance/

## The part YOU notice first: Costs

Your users notice the frozen answers. You notice the invoice, usually a few weeks after launch, when it starts growing faster than your traffic.

To see why, follow the bytes. Cloud providers charge for the data that leaves their network toward the internet, which is called egress, while the data coming in is usually free. Every real-time message makes two trips: from your backend to the real-time server, and from the server to the browsers. In the football app the first trip is tiny, a few hundred bytes that the server turns into ten thousand deliveries, and the second one is the service's job, covered by its plan. With an agent there's no fan-out. Every token is published once and delivered once, to one browser, so the two trips weigh the same. With a hosted service, every byte of every answer crosses the internet twice: first as egress on your cloud bill, then again on the service's bill when it reaches the browser.

Services that count messages multiply the problem. Pusher, for example, counts every message your backend publishes and every message it delivers, so one token seen by one browser is two messages, and a single answer of 4,000 tokens uses 8,000 messages of your daily quota. The bill grows with every word your agents write, and agents are getting more talkative, not less: reasoning models think out loud before answering, and tool calls stream their arguments piece by piece.

Hosting the broadcasting server yourself removes the message count, but the cost only changes form and becomes CPU. Reverb, Soketi, and Mercure do a lot of work for every single event, which doesn't matter for an occasional notification and adds up fast at dozens of events per second for every user. In our benchmark, on the same CPU, Laravel Reverb spent about 240 microseconds per event, Mercure about 100, and Soketi about 70. In practice, a hundred answers streaming at the same time were enough to fill a whole CPU with Reverb, and a few hundred with Mercure or Soketi. You start paying for bigger servers long before you have many users.

## What IQ-Stream does differently

IQ-Stream starts from a different idea: the stream. A stream is one answer, with a beginning and an end. Your backend creates it when the user sends a message, the worker writes events into it while the agent runs, and closes it when the answer is complete or has failed. The server keeps the events of a running stream in memory, numbered in order, and lets them go once the stream is over. There are no topics that live forever, no retention period, and no disk. Your database stays the record of the final conversation answers, as it already is.

Since the server knows where a stream starts, and keeps all of it while it runs, replay comes naturally. The browser connects with `EventSource`, the object every browser already has for Server-Sent Events. When the connection drops, `EventSource` reconnects by itself and sends the ID of the last event it received in the `Last-Event-ID` header. IQ-Stream sends everything after that point, then continues live. A browser that connects late receives the stream from its first event, and one that arrives after the end is told immediately, so it can load the final answer from your backend instead of waiting for nothing.

![IQ-Stream is designed to serve a dense stream of events to a single subscriber.](./streaming.png)

## What's in the repository

The server is written in Rust and compiles to a single binary with no runtime dependencies. Every release is also published as a Docker image for amd64 and arm64, signed, and with an SBOM (the list of every component it's built from) for the day your security team asks. You configure everything with environment variables. With `APP_KEY` and `APP_SECRET` alone it serves one application, and if you have several, it can read their keys from Redis, PostgreSQL, or MySQL. The streams themselves always live in memory, so the server doesn't need any storage to do its job.

Around that core you'll find what you need the day you go to production: HTTPS handled by the server itself or by your reverse proxy, HTTP/2, gzip compression of the events (in our measurements a stream of AG-UI events shrinks to about 15% of its size), heartbeats that stop proxies from closing a connection while a slow tool runs, a health check for your load balancer, stats in Prometheus format, and a graceful shutdown that lets running answers finish before the process exits. The `bench` folder contains the whole benchmark against Mercure, Reverb, and Soketi. The `docs` folder describes the wire protocol and exactly what a browser can rely on, in case you want to write a client for a language we don't cover yet.

## Try it in five minutes

All you need is Docker. Create a `.env` file with a name for your app and a secret of at least 32 bytes:

```bash
echo "APP_KEY=my-app" > .env
echo "APP_SECRET=$(openssl rand -hex 32)" >> .env
```

Start the server and check that it answers:

```bash
docker run -d --name iq-stream --env-file .env -p 8080:8080 ghcr.io/iq-stream/iq-stream:1

curl http://localhost:8080/healthz
# {"status":"ok"}
```

To use a stream you need two tokens. Your backend signs a `pub` token that allows publishing into one specific stream, and keeps it for itself. Then it signs a `sub` token that allows reading that stream, and gives it to the browser, which can't use it to publish anything. A token is just a small JSON payload with the app key, the stream ID, and an expiry time, signed with your secret. It's simple enough to do in the shell:

```bash
set -a; source .env; set +a

b64url() { openssl base64 -A | tr '+/' '-_' | tr -d '='; }
token() {  # token <pub|sub> <stream id>
  body=$(printf '{"app_key":"%s","stream":"%s","exp":%s}' "$APP_KEY" "$2" "$(($(date +%s) + 3600))" | b64url)
  echo "$body.$(printf '%s.%s' "$1" "$body" | openssl dgst -sha256 -hmac "$APP_SECRET" -binary | b64url)"
}

STREAM=Q2hhdC1zdHJlYW0tMDAwMQ
PUB=$(token pub $STREAM) SUB=$(token sub $STREAM)
```

Now subscribe to the stream, playing the part of the browser:

```bash
curl -N "http://localhost:8080/$STREAM?token=$SUB" &
```

Then publish an answer, playing the part of the worker:

```bash
printf '{"data":"Hello"}\n{"data":" world"}\n{"close":"end"}\n' |
  curl -X POST -H "Authorization: Bearer $PUB" -H 'Content-Type: application/x-ndjson' \
       --data-binary @- "http://localhost:8080/$STREAM"
```

The subscriber receives:

```text
retry: 2000

id: 1
data: Hello

id: 2
data:  world

id: closed
event: iq:end
data: {"lastEventId":2}
```

Each line you publish is one event, and the last line closes the stream. The server numbers every event, and that number is what the browser sends back when it reconnects. The final `iq:end` tells every browser that the answer is complete. Notice also that the subscriber connected before anything was published, and the stream simply waited for its worker. In your application this means the browser can connect before or after the job starts, with no handshake to coordinate the two.

In a real application the worker sends all the events of an answer through a single request, writing each line as the model produces it, instead of opening a new request for every token. There's nothing to pace and no message to count.

## Connecting your backend

In your application you won't sign tokens by hand. Install the Python client together with its LangChain adapter:

```bash
pip install iq-stream-langchain
```

Then add four variables to your application's `.env`:

```dotenv
# Where your workers reach IQ-Stream: on your private network if you can
IQ_STREAM_URL=http://iq-stream.internal:8080

# Where browsers reach it: through your proxy, with HTTPS
IQ_STREAM_PUBLIC_URL=https://stream.example.com

IQ_STREAM_APP_KEY=my-app
IQ_STREAM_APP_SECRET=the-same-secret-you-gave-the-server
```

The two addresses are worth a moment. Cloud providers charge for the data that leaves their network toward the internet, which is called egress. With a hosted real-time service, every token travels over the internet twice, from your worker to the service and from the service to the browser, and both trips end up on a bill. When IQ-Stream runs inside the same private network as your workers, the publishing side never touches the internet. The only traffic that leaves your cloud is the answer on its way to the user.

The request where the user sends a message creates a ticket: a new stream ID, plus the token and the URL the browser needs to read it. It starts the agent in the background, passing along only the stream ID, and returns the ticket to the page. Here it's a FastAPI route that hands the run to a Celery worker:

```python
from fastapi import FastAPI
from pydantic import BaseModel
from iq_stream import IQClient

from .tasks import answer_chat

app = FastAPI()
iq = IQClient()  # reads the IQ_STREAM_* variables


class MessageIn(BaseModel):
    message: str


@app.post("/chats/{chat_id}/messages")
def send_message(chat_id: str, body: MessageIn) -> dict:
    # A new stream, and everything the browser needs to read it
    ticket = iq.ticket()

    # The job may wait in the queue: keep the stream open for it
    iq.reserve(ticket.stream_id)

    # Run the agent in a queued job, passing only the stream ID
    answer_chat.delay(chat_id, body.message, ticket.stream_id)

    # {"streamId": "...", "token": "...", "url": "...", "expiresAt": ...}
    return ticket.to_dict()
```

The job opens a publisher on that stream and lets the adapter relay the LangChain agent's run, from the first token to the last tool call:

```python
from celery import shared_task
from langchain.agents import create_agent
from iq_stream import IQClient
from iq_stream_langchain import publish_run

agent = create_agent("anthropic:claude-sonnet-5-5", tools=[search_orders])


@shared_task
def answer_chat(chat_id: str, message: str, stream_id: str) -> None:
    iq = IQClient()
    question = {"messages": load_history(chat_id) + [{"role": "user", "content": message}]}

    with iq.publisher(stream_id) as publisher:
        # Every event of the run reaches the browser right away
        final = publish_run(publisher, agent, question)
        save_answer(chat_id, final["messages"])
    # Leaving the block tells the browser the answer is complete,
    # or that it failed if the agent raised an exception
```

`search_orders`, `load_history()` and `save_answer()` stand for your own tools and persistence. Save the answer inside the `with` block: the stream closes only after it, so a browser that arrives late always finds the final answer in your database. Never put the client or the ticket inside the job's arguments: the client holds your secret, and a queued job waits in its broker as plain data. The stream ID is all the worker needs.

IQ-Stream never reads the events it relays, so the format is your choice: AG-UI, the data stream of the Vercel AI SDK, plain text, or your own. The LangChain adapter sends LangGraph's own stream parts by default, the format `useStream` reads, and AG-UI events with the `iq-stream-langchain[ag-ui]` extra. There are adapters with the same shape for LlamaIndex, CrewAI, Agno and Haystack.

Not working in Python? The same flow is available in PHP with [iq-stream-php](https://github.com/iq-stream/iq-stream-php), which Neuron AI uses natively, and in JavaScript with [@iq-stream/iq-stream](https://github.com/iq-stream/iq-stream-js), which also has adapters for LangChain.js and Mastra, plus bridges for the `useChat` hook of the Vercel AI SDK and for AG-UI front ends like CopilotKit. For any other language, the HTTP interface is small enough to call with the client you already use.

## In the browser

No library needed: a plain `EventSource` does the job. The only thing to add is listening to the three events IQ-Stream uses to tell the page how the stream ended:

```js
const response = await fetch(`/chats/${chatId}/messages`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ message }),
});
const ticket = await response.json();

const source = new EventSource(ticket.url);

source.onmessage = (event) => render(JSON.parse(event.data));

// The answer is complete
source.addEventListener('iq:end', () => source.close());

// The answer stopped before the end
source.addEventListener('iq:fail', (event) => {
  source.close();
  showError(JSON.parse(event.data).reason);
});

// The answer ended while this page was away: load it from your backend
source.addEventListener('iq:gone', () => {
  source.close();
  loadConversation(chatId);
});
```

Compare it with what a broadcasting server asks of you. There's no subscription confirmation to wait for before starting the agent, no code to reorder events or stitch together fragments of large ones, and no gap detection that reloads the whole conversation every time the network blinks. When a user comes back to a chat that's still streaming, your backend signs a new ticket for the same stream with `iq.ticket(stream_id)`, and the page catches up from the first word.

## Running it in production

Browsers and backends connect to the server directly, so in production it answers HTTPS itself. Point a domain or subdomain of its own at it, and give the server a PEM certificate for that name, followed by its chain as Let's Encrypt's `fullchain.pem` is, and its key. The port then answers HTTPS only, with TLS 1.2 and 1.3:

```bash
TLS_CERT_FILE=/etc/letsencrypt/live/stream.example.com/fullchain.pem \
TLS_KEY_FILE=/etc/letsencrypt/live/stream.example.com/privkey.pem \
HTTP2=1 PORT=443 ./iq-stream
```

`HTTP2=1` lets a browser follow all its streams over one connection (see [HTTP/2](https://github.com/iq-stream/iq-stream#http2)). To get the certificate from Let's Encrypt, `certbot certonly --standalone -d stream.example.com` answers its challenge on port 80, which the server leaves free.

Your ACME client renews the files; the server needs no restart. It compares them with what it loaded every minute, and at once on `SIGHUP`, so a renewal hook can run `kill -HUP <pid>`. New connections get the new certificate and open ones keep theirs. A pair it cannot use, such as a new key next to the old certificate halfway through a renewal, is logged as `certificate_reload_failed` and the current certificate stays. Binding port 443 as a non-root user needs `setcap 'cap_net_bind_service=+ep' iq-stream`.

In your own account on a cloud provider, the server can also sit behind the provider's network load balancer, such as AWS's Network Load Balancer or Google Cloud's passthrough Network Load Balancer, with this one server as its target, since a stream's publish and its subscribers must reach the same server (see [Run several servers](https://github.com/iq-stream/iq-stream#run-several-servers)). A TCP listener on port 443 forwards each connection to the server still encrypted, so the server keeps its certificate and everything above holds. Point the load balancer's health check at `/healthz`, over HTTPS.

Backends on the same private network as the server can publish without encryption: `PLAIN_PORT=8080` adds a second port that answers plain HTTP, as the server does without TLS. Keep that port closed to the internet, with a firewall or a security group.

The [README](https://github.com/iq-stream/iq-stream#readme) covers the rest, from HTTPS without a proxy to per-app limits and Prometheus metrics.

## The numbers, and how to check them yourself

I didn't want to build this on impressions, so we benchmarked IQ-Stream against Mercure, Laravel Reverb, and Soketi, each one in its fastest setup, with realistic agent runs: a streamed answer, a tool call, a pause while the tool works, an 8 KB tool result, and the rest of the answer, for a total of 429 events in about ten seconds. One browser in ten dropped its connection in the middle of the run, because that's what happens in real life. A server passed a level only if 99% of the events arrived, and 99% of them reached the browser within a quarter of a second.

On a single vCPU of an AWS Graviton4 machine, Laravel Reverb couldn't hold the lowest level of 100 answers streaming at the same time, Mercure held 100, and Soketi held 300. IQ-Stream held every level we gave it, up to 3,500, delivering more than 148,000 events per second at about 7 microseconds of CPU per event. The browsers that reconnected to Mercure, Reverb, or Soketi lost about 50 of their 429 events each. None of the 3,859 browsers that reconnected to IQ-Stream missed a single one.

These are our numbers, measured without TLS and with IQ-Stream grouping events into writes every 50 milliseconds (`FLUSH_INTERVAL_MS=50`). The full methodology is in the repository, and that's the nice part of publishing the code: you don't have to trust me. With Docker installed, this runs the same comparison on your machine in about twelve minutes:

```bash
git clone https://github.com/iq-stream/iq-stream.git
cd iq-stream
bench/run.sh
```

If your results are different, open an issue. I want to know.

## The license, in plain words

IQ-Stream is released under the Business Source License 1.1, and since many of you will ask, I'll be precise: it isn't an open source license in the OSI sense. The source code is public, and you can read it, modify it, build it, and use it in production for free, as long as two things are true. You run a single production instance of the server at a time, counting your whole company, while instances used for development and testing don't count. And you don't offer it as a streaming service that lets other developers connect their own applications to it. Running it for your own products is fine, including the SaaS products you sell to your customers, and so is an agency running it on a client's own infrastructure for that client's apps. Four years after each version is published, that version becomes available under the AGPL-3.0, which is an open source license.

If you need several servers working as one, that's what IQ-Stream Enterprise is for. If you'd rather not run anything yourself, there's a managed version at [iq-stream.dev](https://iq-stream.dev) with a free plan. The client libraries for PHP, Python, and JavaScript are MIT licensed.

## When you don't need IQ-Stream

I'd rather you use the right tool than mine. If your agent answers in a few seconds and runs comfortably inside the HTTP request, stream it straight from the controller: Neuron AI supports that natively, and you need no extra infrastructure. If you need presence, notifications, live dashboards, or chat between users, that's exactly the traffic Pusher, Reverb, Soketi, and Mercure were built for. Many applications will end up using both, a broadcasting server for notifications and IQ-Stream for the agent's answers. They solve different problems.

## Frequently asked questions

### What is IQ-Stream?

IQ-Stream is a self-hosted server that relays the output of AI agents and LLMs from an application backend to users' browsers in real time, over Server-Sent Events. The backend publishes events with plain HTTP requests, and a browser that loses its connection receives every event it missed as soon as it reconnects.

### Is IQ-Stream open source?

The source code is public on GitHub under the Business Source License 1.1, which allows free production use of one instance, as long as you don't resell it as a streaming service. It's a source-available license, not an OSI open source license, and each version converts to the AGPL-3.0 four years after its release.

### Does IQ-Stream need Redis or a database?

No. Streams live in the server's memory and are released when each answer ends. Redis, PostgreSQL, or MySQL are optional, and only store the keys of your apps when one server serves more than one application.

### Do I need Neuron AI or PHP to use it?

No. Any backend that can make an HTTP request can publish to IQ-Stream. There are official clients for PHP, Python, and JavaScript, plus adapters for LangChain, Mastra, the Vercel AI SDK, and AG-UI front ends.

### What happens when the user's connection drops?

The browser's `EventSource` reconnects automatically and sends the ID of the last event it received. IQ-Stream replays everything after it and continues live, with no gaps and no duplicates. If the answer ended while the browser was offline, the page receives `iq:gone` and can load the final answer from your backend.

### Does IQ-Stream store my users' conversations?

No. It holds an answer in memory only while it's being written, and after the end it remembers only how the stream ended, for one minute by default, to answer browsers that reconnect late. Your database remains the only record of the conversation.

### Which LLMs and event formats does it support?

All of them. IQ-Stream sits after the model and never reads the events it relays, so it works with OpenAI, Anthropic, Gemini, or a local model, and with any format: AG-UI, the Vercel AI SDK data stream, plain text, or your own.

## Wrapping up

Streaming is the moment your agent meets the person using it, and it's the first thing users judge. With IQ-Stream on GitHub, you can run the piece of infrastructure I wish I had when I started building agents in PHP on your own servers, and read every line of how it works. Try it with your agents, and if you hit a limit I didn't think of, open an issue on [GitHub](https://github.com/iq-stream/iq-stream). That's exactly how this whole project started.
