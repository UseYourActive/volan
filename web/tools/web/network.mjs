// For whoever starts a container and then a browser: waits until the network of this computer stays as it is.
import { readFileSync } from 'node:fs';

const TENTATIVE = 0x40;
const DUPLICATE = 0x08; // stays tentative for ever, so nobody waits for it
/** Whether Linux still checks a new address of the network, from the text of /proc/net/if_inet6. */
export const networkIsChanging = (addresses) => addresses.split('\n').some((line) => {
  const flags = parseInt(line.trim().split(/\s+/)[4], 16);
  return (flags & TENTATIVE) !== 0 && (flags & DUPLICATE) === 0;
});

/**
 * A new container gets its address about two seconds after it answers. In that moment Chromium drops every request that
 * waits for a connection (ERR_NETWORK_CHANGED), and the page stays empty. Other systems than Linux have no such file.
 */
export async function untilNetworkIsCalm({ read = () => readFileSync('/proc/net/if_inet6', 'utf8'), pause = 100, tries = 100 } = {}) {
  for (let i = 0; i < tries; i++) {
    let addresses;
    try { addresses = read(); } catch { return true; }
    if (!networkIsChanging(addresses)) return true;
    await new Promise((r) => setTimeout(r, pause));
  }
  return false;
}
