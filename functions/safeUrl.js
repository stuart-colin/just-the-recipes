const net = require('node:net');

const MAX_URL_LENGTH = 2048;

/**
 * @param {string} ip
 * @returns {boolean}
 */
function isBlockedIpv4(ip) {
  const parts = ip.split('.').map((part) => Number(part));
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return true;
  }
  return isBlockedIpv4Parts(parts[0], parts[1], parts[2], parts[3]);
}

/**
 * @param {number} a
 * @param {number} b
 * @param {number} c
 * @param {number} d
 */
function isBlockedIpv4Parts(a, b, c, d) {
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a >= 224) return true;
  return false;
}

/**
 * @param {string} part
 * @returns {string[] | null}
 */
function parseIpv6Groups(part) {
  if (!part) return [];
  const bits = part.split(':');
  const last = bits[bits.length - 1];
  if (last && last.includes('.')) {
    const octets = last.split('.').map((octet) => Number(octet));
    if (
      octets.length !== 4 ||
      octets.some((octet) => !Number.isInteger(octet) || octet < 0 || octet > 255)
    ) {
      return null;
    }
    bits.pop();
    bits.push(((octets[0] << 8) | octets[1]).toString(16));
    bits.push(((octets[2] << 8) | octets[3]).toString(16));
  }
  return bits;
}

/**
 * @param {string} ip
 * @returns {number[] | null}
 */
function expandIpv6(ip) {
  const pieces = ip.toLowerCase().split('::');
  if (pieces.length > 2) return null;
  const head = parseIpv6Groups(pieces[0]);
  if (!head) return null;
  let groups = head;
  if (pieces.length === 2) {
    const tail = parseIpv6Groups(pieces[1]);
    if (!tail) return null;
    const missing = 8 - head.length - tail.length;
    if (missing < 0) return null;
    groups = [...head, ...Array(missing).fill('0'), ...tail];
  }
  if (groups.length !== 8) return null;
  const nums = [];
  for (const group of groups) {
    if (!/^[0-9a-f]{1,4}$/.test(group)) return null;
    nums.push(parseInt(group, 16));
  }
  return nums;
}

/**
 * @param {string} ip
 * @returns {boolean}
 */
function isBlockedIpv6(ip) {
  const nums = expandIpv6(ip);
  if (!nums) return true;
  const [a, b, c, d, e, f, g, h] = nums;
  if (nums.every((part) => part === 0)) return true;
  if (nums.slice(0, 7).every((part) => part === 0) && h === 1) return true;
  if ((a & 0xfe00) === 0xfc00) return true;
  if ((a & 0xffc0) === 0xfe80 || (a & 0xffc0) === 0xfec0) return true;
  if ((a & 0xff00) === 0xff00) return true;
  const embedded = (hi, lo) => isBlockedIpv4Parts((hi >> 8) & 255, hi & 255, (lo >> 8) & 255, lo & 255);
  if (a === 0 && b === 0 && c === 0 && d === 0 && e === 0 && f === 0xffff) {
    return embedded(g, h);
  }
  if (a === 0 && b === 0 && c === 0 && d === 0 && e === 0 && f === 0) {
    return embedded(g, h);
  }
  if (a === 0x2002) return embedded(b, c);
  return false;
}

/**
 * Fail closed for addresses that are not a public unicast target.
 * @param {string} ip
 * @returns {boolean}
 */
function isBlockedIp(ip) {
  const version = net.isIP(ip);
  if (version === 4) return isBlockedIpv4(ip);
  if (version === 6) return isBlockedIpv6(ip);
  return true;
}

/**
 * @param {string} hostname
 */
function bareHost(hostname) {
  return hostname.toLowerCase().replace(/\.$/, '').replace(/^\[|\]$/g, '');
}

/**
 * @param {string} hostname
 */
function isBlockedHostname(hostname) {
  const host = bareHost(hostname);
  if (!host) return true;
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) return true;
  if (host === 'metadata.google.internal' || host.endsWith('.metadata.google.internal')) return true;
  if (net.isIP(host)) return isBlockedIp(host);
  return false;
}

/**
 * Protocol, credential, and address check. DNS resolution happens at fetch time.
 * @param {unknown} input
 * @returns {{ ok: true, href: string, hostname: string } | { ok: false, code: 'invalid-url' | 'blocked-host' }}
 */
function checkRecipeUrl(input) {
  if (typeof input !== 'string') return { ok: false, code: 'invalid-url' };
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) return { ok: false, code: 'invalid-url' };

  let url;
  try {
    url = new URL(trimmed);
  } catch {
    return { ok: false, code: 'invalid-url' };
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { ok: false, code: 'invalid-url' };
  }
  if (url.username || url.password) return { ok: false, code: 'invalid-url' };
  if (isBlockedHostname(url.hostname)) return { ok: false, code: 'blocked-host' };

  return { ok: true, href: url.href, hostname: bareHost(url.hostname) };
}

module.exports = {
  checkRecipeUrl,
  isBlockedIp,
  isBlockedHostname,
};
