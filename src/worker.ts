import { ExtensionContext } from 'asyar-sdk/worker';
import { CommandArgs, execSh, firstLine, serveCommands, str } from './kit';
import manifest from '../manifest.json';

/**
 * Tailnet shortcuts for the launcher.
 *
 * Read-only by default: `status`, `hosts`, `ip` and `ping` never change state.
 * `exit-node` is the one mutating command, and it only ever calls
 * `tailscale set --exit-node=…` — never `up`, `down` or `logout`, so a stray
 * click cannot drop the tailnet connection.
 *
 * `/usr/local/bin/tailscale` is a wrapper script outside /bin and /usr/bin, so
 * every call goes through `execSh()`; a direct spawn would silently never run.
 */

const EXT_ID = 'com.prismatic7.tailscale';
const TAILSCALE = '/usr/local/bin/tailscale';

/** Hostname or tailnet IPv4. A leading `-` is refused so a value can never
 *  become a CLI flag once it reaches argv. */
const HOST = /^[A-Za-z0-9.-]{1,63}$/;

/**
 * Cheap calls get 20 s. `execSh` defaults to 120 s, which is far too long for a
 * status read: a stuck tailnet should fail visibly, not hang the HUD.
 */
const READ_MS = 20_000;

interface Peer {
  HostName?: string;
  Online?: boolean;
}

interface StatusJson {
  BackendState?: string;
  Self?: { HostName?: string };
  Peer?: Record<string, Peer>;
}

const context = new ExtensionContext();

function host(args: CommandArgs, required: boolean): string {
  const value = str(args, 'host');
  if (!value) {
    if (required) throw new Error('no host given — expected a hostname or tailnet IPv4');
    return '';
  }
  if (!HOST.test(value) || value.startsWith('-')) {
    throw new Error(`bad host "${value}" — expected 1-63 characters of A-Z a-z 0-9 . -`);
  }
  return value;
}

function tailscale(args: string[], timeoutMs: number = READ_MS) {
  return execSh(context, TAILSCALE, args, { timeoutMs });
}

async function status(): Promise<StatusJson> {
  const result = await tailscale(['status', '--json']);
  if (result.code !== 0) {
    throw new Error(firstLine(result.stderr, `tailscale status exited ${result.code}`));
  }
  try {
    return JSON.parse(result.stdout) as StatusJson;
  } catch {
    throw new Error('tailscale status --json did not return JSON');
  }
}

serveCommands(context, EXT_ID, manifest, {
  'status': async () => {
    const data = await status();
    const peers = Object.values(data.Peer ?? {});
    const online = peers.filter((peer) => peer.Online === true).length;
    return `${data.BackendState ?? 'unknown'} · ${data.Self?.HostName ?? 'unknown'} · ${online}/${peers.length} peers online`;
  },

  'hosts': async () => {
    const data = await status();
    const peers = Object.values(data.Peer ?? {});
    const online = peers
      .filter((peer) => peer.Online === true && peer.HostName)
      .map((peer) => peer.HostName as string);
    if (online.length === 0) return 'no peers online';
    const preview = online.slice(0, 2).join(', ');
    const more = online.length > 2 ? ', …' : '';
    return `${peers.length} peers · ${preview}${more}`;
  },

  'ip': async () => {
    const result = await tailscale(['ip', '-4']);
    if (result.code !== 0) {
      throw new Error(firstLine(result.stderr, `tailscale ip exited ${result.code}`));
    }
    return firstLine(result.stdout, 'no IPv4 address');
  },

  'exit-node': async (args: CommandArgs) => {
    const hostname = host(args, false);
    const result = await tailscale(['set', hostname ? `--exit-node=${hostname}` : '--exit-node=']);
    if (result.code !== 0) {
      throw new Error(firstLine(result.stderr, `tailscale set exited ${result.code}`));
    }
    return hostname ? `exit node → ${hostname}` : 'exit node cleared';
  },

  'ping': async (args: CommandArgs) => {
    const hostname = host(args, true);
    const result = await tailscale(['ping', '--timeout=5s', hostname], 15_000);
    if (result.code !== 0) {
      throw new Error(firstLine(result.stderr || result.stdout, `tailscale ping exited ${result.code}`));
    }
    return firstLine(result.stdout, 'no response');
  },
});
