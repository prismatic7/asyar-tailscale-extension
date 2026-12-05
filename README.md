# Tailscale

Tailnet status from the search bar: backend state and peer count, online peers, this machine's address, the exit node, and a ping.

Host values are limited to 1–63 characters of `A-Z a-z 0-9 . -` and may not start with a dash.

| Command | What it does | Argument |
| --- | --- | --- |
| Tailscale · Status | Backend state, hostname and peer count | — |
| Tailscale · Hosts | List online peers on the tailnet | — |
| Tailscale · IP | Show this machine's IPv4 tailnet address | — |
| Tailscale · Exit node | Set or clear the exit node | `host` — hostname; blank to clear |
| Tailscale · Ping | Ping a peer over the tailnet | `host` — hostname or tailnet IP |

## Permissions

- `shell:spawn` — run `/bin/sh` and the `tailscale` binary. `tailscale` lives under `/usr/local/bin`, outside the auto-trusted `/bin` and `/usr/bin` set, so calls go through `/bin/sh` with each argument quoted.

## Requires

- The Tailscale app, whose CLI wrapper is at `/usr/local/bin/tailscale` — `brew install --cask tailscale-app`, then sign in.
