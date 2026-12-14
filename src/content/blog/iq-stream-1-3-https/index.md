---
title: 'IQ-Stream 1.3: Automatic HTTPS With Let’s Encrypt for Your AI Agent Streams'
description: 'IQ-Stream 1.3 gets and renews its own Let’s Encrypt certificate: one environment variable, port 443 only, and no restart to renew. Bring your own certificate files if you prefer.'
date: 2026-12-14
author: 'Valerio Barbera'
cover: ./cover.png
coverAlt: 'Let’s Encrypt, built in. ACME_DOMAIN=stream.example.com, and the server answers https://stream.example.com.'
---

IQ-Stream 1.3.0 is on GitHub: [github.com/iq-stream/iq-stream](https://github.com/iq-stream/iq-stream/releases/tag/1.3.0). It adds one feature, and it's the first thing you need when the server leaves your laptop: HTTPS.

The server can now get its own certificate from Let's Encrypt when it starts, and renew it by itself before it expires. You give it the domain name with one environment variable, `ACME_DOMAIN`, and there's nothing else to install, schedule, or reload. If you already manage certificates your own way, nothing changes for you: the server still accepts a certificate you provide as files, and picks up the renewed ones without a restart.

As usual, I'll start from the basics. Many of you are putting your first agent in front of real users right now, and the reasons a streaming server needs HTTPS aren't obvious until you have to deploy your production infrastructure. Then we'll look at what the server does on its own, and at the two ways to configure it, with commands you can copy and paste.

## The browser connects to the streaming server directly

Let me recall how IQ-Stream fits into your application, because it explains everything that follows. When a user sends a message, your backend starts the agent in a background job and gives the page a ticket: a URL that points to the streaming server, with a token that allows reading that one answer. The page opens the URL with `EventSource`, the object every browser has for Server-Sent Events, and from that moment the tokens travel from IQ-Stream to the browser without passing through your PHP application.

```js
// ticket.url looks like https://stream.example.com/<stream id>?token=<token>
const source = new EventSource(ticket.url);

source.onmessage = (event) => render(JSON.parse(event.data));
```

So the streaming server isn't an internal piece of your infrastructure, like a database or a Redis instance that only your backend talks to. It lives on the internet, exactly like your website, and every user's browser connects to it. That's why it needs HTTPS, and not because a security checklist says so. Browsers simply won't work with it otherwise.

## Three reasons HTTPS isn't optional for agent streams

HTTPS is plain HTTP traveling inside an encrypted connection. The encryption is done by a protocol called TLS, which is why you'll often see the two names used as synonyms. Here's what it means in practice for a streaming server.

The first reason is the browser itself. Your application is served over HTTPS, as every application is today. When a page loaded over HTTPS tries to open a connection to an `http://` address, the browser blocks it as mixed content: the request never leaves the page, and `EventSource` only reports an error. In development you don't notice, because browsers treat `localhost` as a special case. In production it's the first thing that breaks.

The second reason is what travels on that connection. The ticket's token is in the URL, and the answer contains whatever your agent writes, including what its tools read from your database. Over plain HTTP, anyone on the same network as your user, say the Wi-Fi of a coffee shop or of a train, can read both, and with the token they can follow the answer themselves until it expires.

The third reason is speed, and it's the least known. A browser opens at most six HTTP/1.1 connections to the same server. A user with seven chats streaming at the same time, maybe in different tabs, waits on the seventh until one of the others finishes. HTTP/2 carries all of them over a single connection, and browsers only speak HTTP/2 over HTTPS.

![Where IQ-Stream sits: the browser reads the stream over SSE and HTTPS, while your backend publishes each token to it over HTTP inside your infrastructure.](./architecture.png)

## Why you need a certificate, and why it expires

Encryption alone isn't enough. The browser also wants to be sure it's talking to `stream.example.com` and not to someone pretending to be it. That's what a certificate is for: a small file that says "this key belongs to stream.example.com", signed by a certificate authority, an organization browsers trust to verify this kind of claim. Think of it as an identity card. You're the one carrying it, but it's worth something only because an office everyone recognizes put its stamp on it.

A certificate you sign yourself, called self-signed, doesn't work here. When you open a web page with a self-signed certificate, the browser at least shows a warning with a button to continue anyway. A background connection like `EventSource` has no warning page to click through. It fails quietly, and your user waits for an answer that never starts.

Let's Encrypt is a free certificate authority, and a large part of the web uses it. It doesn't issue certificates through forms on a website: a program on your server asks for them with a protocol called ACME, proves that it controls the domain, and receives the certificate a few seconds later. Its certificates last 90 days, on purpose, so that nobody renews them by hand, and Let's Encrypt has already announced it will cut that to 45 days by February 2028, following the rules of the whole industry. If you've ever renewed a document at an Italian municipal office, you already know why automating this is worth it. Once every 90 days is too often for anything done by hand, and the day you forget, your users can't connect.

## How you handled HTTPS until 1.2

IQ-Stream could already speak HTTPS before this release, but you had to bring the certificate manually. In practice that meant one of two setups.

The first was a reverse proxy in front of the server, Nginx or Caddy, handling the encryption. The 1.0 announcement showed the Nginx configuration for it, and you may remember it wasn't a simple `proxy_pass`. A proxy in front of a stream must be told not to buffer the events and not to cut connections that stay open for minutes, otherwise tokens arrive in bursts or answers stop halfway. It works, but it's a second server to install, configure, update, and monitor, and its only job is encryption.

The second was certbot, or another ACME client, writing certificate files that IQ-Stream reads. One hop less, but still a separate tool with its own schedule, its own renewal hook, and usually port 80 open for its check.

Neither setup is wrong, and both are still supported. But for the most common case, one server and one domain, that's a lot of moving parts around something the server can do by itself.

## What IQ-Stream 1.3 does for you

From 1.3, IQ-Stream includes an ACME client. When the server starts with `ACME_DOMAIN` set, it asks Let's Encrypt for the certificate of that domain, proves it controls the domain, and starts serving HTTPS as soon as the certificate arrives, which usually takes a few seconds.

To prove control, Let's Encrypt connects to your domain and asks the server for a special answer. Most ACME clients give that answer on port 80, which is why certbot usually needs it open. IQ-Stream answers on port 443, the same HTTPS port it uses for browsers, with a method called TLS-ALPN-01. Port 80 stays closed, and the only port open to the internet is the one your users already need.

The certificate and the server's account at Let's Encrypt are saved as files in a folder, `/var/lib/iq-stream` unless you choose another one with `ACME_DIR`. When the server restarts and finds a valid certificate there, it serves it from the first second and asks Let's Encrypt for nothing.

Renewal starts when a third of the certificate's life is left, which is 30 days out of the current 90. It follows whatever lifetime Let's Encrypt gives, so the move to 45 days won't ask anything of you. And it needs no restart: connections already open keep the certificate they started with, and new connections get the new one. For a website this is a nice detail. For a streaming server it matters a lot more, because an answer that has been streaming for three minutes isn't interrupted by a certificate renewed in the middle of it.

The server is also careful with Let's Encrypt's limits. Let's Encrypt allows a domain only 5 failed checks per hour, so before asking, IQ-Stream tries the check itself: it connects to port 443 of your domain and waits until that connection actually reaches it. A firewall rule you forgot, or a load balancer that hasn't found the server yet, then costs you none of those five attempts. If the connection still doesn't come back after two minutes, the server asks anyway, because some networks never let a machine reach its own public address. And if a request fails, the server keeps running, on the certificate it already has if there is one, and tries again after 1 minute, then 10, then 100, then once a day.

A few more things come with the encryption without any setting. The server speaks TLS 1.2 and 1.3. With current browsers it uses a post-quantum key exchange, which protects what someone records off the wire today from being decrypted by a quantum computer in the future. And a browser that reconnects after a network drop can resume its encrypted session without repeating the full handshake. That last one fits IQ-Stream's job well, since a phone reconnecting in the middle of an answer is everyday life, not an edge case.

## Option 1: let the server get its own certificate

You need three things before starting. First, a domain or subdomain for the streaming server, like `stream.example.com`, with a DNS `A` record pointing to the server's public IP address. If the domain also has an `AAAA` record for IPv6, Let's Encrypt tries that address first, so it must reach the server too (setting `HOST=::` makes the server listen on both IPv6 and IPv4). Second, port 443 open to the whole internet and forwarded to the server's port. Let's Encrypt checks from addresses it doesn't publish, on purpose, so you can't allow only its IPs in your firewall. Third, the server must be able to open HTTPS connections to the internet, to reach Let's Encrypt.

Keep your `.env` file with `APP_KEY` and `APP_SECRET` from the quick start, and start the container with the domain:

```bash
docker run -d --name iq-stream --restart unless-stopped --env-file .env \
  -e ACME_DOMAIN=stream.example.com -e HTTP2=1 \
  -v iq-stream-certificates:/var/lib/iq-stream -p 443:8080 \
  ghcr.io/iq-stream/iq-stream:1
```

The `-p 443:8080` part sends the public port 443 to the port the server listens on inside the container. `HTTP2=1` lets a browser follow all its streams over one connection, as we saw above. The volume is the part not to forget. It keeps the certificate when you deploy a new container, and that matters because Let's Encrypt issues the same certificate at most 5 times a week: a server starting with an empty folder at every deploy would run out after five deploys.

If you prefer Docker Compose, this is the whole file, with `APP_SECRET` taken from your shell or from a `.env` file next to it:

```yaml
services:
  iq-stream:
    image: ghcr.io/iq-stream/iq-stream:1
    restart: unless-stopped
    stop_grace_period: 35s
    ports: ["443:8080"]
    environment:
      ACME_DOMAIN: stream.example.com
      HTTP2: 1
      APP_KEY: my-app
      APP_SECRET: ${APP_SECRET}
    volumes:
      - certificates:/var/lib/iq-stream

volumes:
  certificates:
```

Follow the log with `docker logs -f iq-stream`. You'll see the request, then the certificate with the moment it expires:

```json
{"timestamp":"2026-12-11T22:39:18.504408Z","level":"INFO","message":"certificate_requested","domain":"stream.example.com","authority":"https://acme-v02.api.letsencrypt.org/directory"}
{"timestamp":"2026-12-11T22:39:19.370902Z","level":"INFO","message":"certificate_reloaded"}
{"timestamp":"2026-12-11T22:39:19.371066Z","level":"INFO","message":"certificate_issued","domain":"stream.example.com","not_after":"2027-03-11T22:39:18.000Z"}
```

Then check it from any machine:

```bash
curl https://stream.example.com/healthz
# {"status":"ok"}
```

Until the first certificate arrives, the server refuses HTTPS connections, so don't worry if this check fails during the first seconds. Also note that setting `ACME_DOMAIN` means you accept Let's Encrypt's [Subscriber Agreement](https://letsencrypt.org/repository/).

### Try your setup without spending real attempts

Since a mistake in DNS or in the firewall costs one of the 5 failed checks per hour, you can rehearse against Let's Encrypt's staging environment first. It runs the same checks, but issues certificates browsers don't trust. Add one variable to the command above:

```bash
-e ACME_CA=https://acme-staging-v02.api.letsencrypt.org/directory
```

When the log shows `certificate_issued`, remove the variable and start the container again. The server keeps the staging certificate in a separate folder, so it requests the real one at the next start and never serves the trial one in its place.

### Without Docker

The server is a single binary. Binding port 443 as a regular user needs one capability, and the certificate folder must belong to the user running the server:

```bash
sudo setcap 'cap_net_bind_service=+ep' ./iq-stream
sudo mkdir -p /var/lib/iq-stream && sudo chown "$USER" /var/lib/iq-stream

ACME_DOMAIN=stream.example.com HTTP2=1 PORT=443 ./iq-stream
```

For a permanent setup, the [README](https://github.com/iq-stream/iq-stream#https-in-the-server) has a systemd unit that creates the folder and grants the capability for you.

### When the certificate doesn't arrive

If something is wrong, the server logs `certificate_request_failed` with the reason in Let's Encrypt's own words, and the end of the reason tells you where to look:

| The reason ends with | What happened | What to do |
| --- | --- | --- |
| `error:dns)` | Let's Encrypt found no address for the domain | Create the `A` record, pointing to the server |
| `error:connection)` | Nothing answered on port 443 | Open port 443 to every address in your firewall or security group, and forward it to the server |
| `error:tls)` or `error:unauthorized)` | Something else answered on port 443 | Point the domain at this server only, and make anything in front pass connections through still encrypted |
| `error:rateLimited)` | Too many certificates or failed checks for the domain | Wait until the time in the reason: the server tries again by itself |

A common case of the third row is a domain managed on Cloudflare with its proxy turned on. Cloudflare answers port 443 itself, so Let's Encrypt never reaches IQ-Stream. Set that DNS record to "DNS only" and the check goes through. A cloud network load balancer, on the other hand, works fine: AWS's Network Load Balancer or Google Cloud's passthrough load balancer, with a TCP listener on port 443, pass each connection to the server still encrypted. Point their health check at `/healthz` over HTTPS.

## Option 2: bring your own certificate

The integrated client covers the most common case, but there are good reasons to keep managing certificates yourself. Your company may have its own certificate authority. The server may live on a private network, with a name Let's Encrypt can't check from the internet. You may already have a wildcard certificate for your domain, or a certificate pipeline that every other service of yours uses. In all these cases, give the server two files instead of `ACME_DOMAIN`: the certificate in PEM format followed by its chain, like Let's Encrypt's `fullchain.pem`, and its private key.

```dotenv
TLS_CERT_FILE=/etc/letsencrypt/live/stream.example.com/fullchain.pem
TLS_KEY_FILE=/etc/letsencrypt/live/stream.example.com/privkey.pem
HTTP2=1
```

With Docker, mount the folder that holds the files, not the files one by one: a single mounted file stays the old one when your tool replaces it during a renewal. For certbot, mount the whole `/etc/letsencrypt`, because its `live` folder only contains links to files in `archive`:

```bash
docker run -d --name iq-stream --restart unless-stopped --env-file .env \
  -e TLS_CERT_FILE=/etc/letsencrypt/live/stream.example.com/fullchain.pem \
  -e TLS_KEY_FILE=/etc/letsencrypt/live/stream.example.com/privkey.pem \
  -e HTTP2=1 \
  -v /etc/letsencrypt:/etc/letsencrypt:ro -p 443:8080 \
  ghcr.io/iq-stream/iq-stream:1
```

The image runs as a non-root user with uid 65532, so make sure that user can read the files, the private key included. It's the detail that most often stops a first start.

Renewal stays in the hands of your tool, and the server needs no restart for it. It compares the files with what it loaded every minute, and switches to the new certificate as soon as they change, with open connections keeping the old one. If you don't want to wait for that minute, a `SIGHUP` signal makes it read the files at once, which with certbot becomes a deploy hook:

```bash
certbot renew --deploy-hook "docker kill -s HUP iq-stream"
```

If you still need to get those files the first time, `certbot certonly --standalone -d stream.example.com` answers its check on port 80, which IQ-Stream leaves free. And if a renewal ever leaves a pair the server can't use, for example a new key next to the old certificate halfway through the update, the server logs `certificate_reload_failed` and keeps serving the current certificate.

One last rule: it's one or the other. If you set both `ACME_DOMAIN` and `TLS_CERT_FILE`, the server refuses to start and tells you why.

If your certificate comes from a company authority, your PHP backend needs to trust it too when it publishes over HTTPS. The PHP client takes the authority's certificate as an option:

```php
use IQStream\IQClient;
use IQStream\Transport\TlsOptions;

$iq = IQClient::fromEnvironment(tls: new TlsOptions(caFile: '/path/to/company-ca.pem'));
```

## Keep your backend's traffic on the private network

Browsers need HTTPS, but your workers may not. If they run on the same private network as IQ-Stream, they can publish over plain HTTP on a second port, which saves them the encryption work and keeps the first trip of every token inside your network. `PLAIN_PORT` opens that port next to the HTTPS one:

```bash
docker run -d --name iq-stream --restart unless-stopped --env-file .env \
  -e ACME_DOMAIN=stream.example.com -e HTTP2=1 -e PLAIN_PORT=8081 \
  -v iq-stream-certificates:/var/lib/iq-stream \
  -p 443:8080 -p 10.0.1.5:8081:8081 \
  ghcr.io/iq-stream/iq-stream:1
```

Here `10.0.1.5` stands for the private address of the machine. Publishing the port only on that address keeps it off the internet, and you should also keep it closed in your firewall or security group, because anything that reaches it talks to the server without encryption.

On the PHP side, the client already knows about the two addresses. Your workers publish to the private one, and the tickets you give to the browser point to the public one:

```dotenv
# Where your workers publish: the plain port, on the private network
IQ_STREAM_URL=http://10.0.1.5:8081

# Where browsers connect: the public domain, with HTTPS
IQ_STREAM_PUBLIC_URL=https://stream.example.com

IQ_STREAM_APP_KEY=my-app
IQ_STREAM_APP_SECRET=the-same-secret-you-gave-the-server
```

## What changes in your application code

Nothing, apart from the address. The events your agents publish, the tickets your backend signs, and the way the browser reads the stream are exactly the same. The only difference is that the ticket's URL now starts with `https://`. If you use Neuron AI, your agent keeps sending its events through the same channel:

```php
use IQStream\IQClient;
use NeuronAI\Chat\Messages\UserMessage;
use NeuronAI\Workflow\Streaming\Channel\IQStreamChannel;

MyAgent::make()
    ->setThreadId($chatId)
    ->setChannel(fn () => new IQStreamChannel(IQClient::fromEnvironment(), $streamId))
    ->chat(new UserMessage($message), stream: true);
```

If you run the `1` tag of the image, your next pull already gets 1.3. Note that the image now lives under `ghcr.io/iq-stream/iq-stream`, so update the name if you started from the 1.0 announcement. Stop the old container with a grace period, so the answers in progress can finish, then start the new one with one of the commands above:

```bash
docker pull ghcr.io/iq-stream/iq-stream:1
docker stop -t 35 iq-stream && docker rm iq-stream
```

If you had Nginx or Caddy in front of the server only for HTTPS, you can now point the domain straight at the server and retire the proxy. If the proxy also does other work for you, it keeps working as before: without `ACME_DOMAIN` or certificate files, the server answers plain HTTP exactly like in 1.2.

## Frequently asked questions

### Does IQ-Stream support HTTPS?

Yes. IQ-Stream answers HTTPS itself, with TLS 1.2 and 1.3 and optional HTTP/2. Since version 1.3 it can get and renew its certificate from Let's Encrypt automatically when you set `ACME_DOMAIN`, or it can use certificate files you provide with `TLS_CERT_FILE` and `TLS_KEY_FILE`.

### Why does a Server-Sent Events server need HTTPS?

Because the browser connects to it directly. A page served over HTTPS can't open an `EventSource` to an `http://` address, since browsers block it as mixed content. HTTPS also protects the subscribe token and the content of the answer on public networks, and it's required for browsers to use HTTP/2, which removes the limit of six connections per server.

### How does IQ-Stream get a Let's Encrypt certificate?

It uses the ACME protocol with the TLS-ALPN-01 challenge: Let's Encrypt connects to port 443 of your domain, and IQ-Stream proves it controls the domain on that same port. The certificate is saved in `ACME_DIR`, `/var/lib/iq-stream` by default, and renewed when a third of its life is left.

### Do I need to open port 80?

No. With `ACME_DOMAIN`, IQ-Stream completes the Let's Encrypt check on port 443, so port 443 is the only port that must be open to the internet.

### Does the server restart to renew the certificate?

No. Whether the certificate comes from Let's Encrypt or from your files, the server loads the new one while running. Open connections keep the certificate they started with, so streaming answers aren't interrupted, and new connections get the new one.

### Can I use my own certificate instead of Let's Encrypt?

Yes. Set `TLS_CERT_FILE` to a PEM certificate followed by its chain and `TLS_KEY_FILE` to its private key. The server checks the files every minute, and immediately on `SIGHUP`, so your existing renewal tool keeps working.

### Can I put IQ-Stream behind Cloudflare or a load balancer?

A network load balancer that forwards connections still encrypted, like AWS's Network Load Balancer with a TCP listener on port 443, works with both options. A proxy or CDN that decrypts HTTPS itself, like Cloudflare with its proxy enabled, prevents the Let's Encrypt check from reaching the server: set the DNS record to "DNS only" when you use `ACME_DOMAIN`.

### Can my backend publish without encryption?

Yes, on a private network. `PLAIN_PORT` adds a second port that answers plain HTTP, for workers that reach the server privately. Keep that port closed to the internet.

## Try it in your agentic application

Many of you have an agent that streams beautifully on `localhost`, and the step to production looked like a weekend spent between DNS, certbot, and proxy configuration. With 1.3, that step is a subdomain pointing at a server, port 443 open, and one environment variable. The self-hosted server is free to run in production for your own applications, and everything is on [GitHub](https://github.com/iq-stream/iq-stream), with the full HTTPS guide in the [README](https://github.com/iq-stream/iq-stream#https-in-the-server).

Start the container with your domain, watch the `certificate_issued` line appear in the log, and point your agent's tickets at the new address. If the certificate doesn't arrive and the table above doesn't help, open an issue on [GitHub](https://github.com/iq-stream/iq-stream/issues) with the `certificate_request_failed` line from your log. As always, I want to know.
