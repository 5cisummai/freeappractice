import { BlockList, isIP } from 'node:net';

// Railway sets X-Real-IP to its peer. Only a Cloudflare peer may supply the visitor IP.
// Keep in sync with https://www.cloudflare.com/ips-v4 and https://www.cloudflare.com/ips-v6.
const cloudflare = new BlockList();
for (const cidr of [
	'173.245.48.0/20',
	'103.21.244.0/22',
	'103.22.200.0/22',
	'103.31.4.0/22',
	'141.101.64.0/18',
	'108.162.192.0/18',
	'190.93.240.0/20',
	'188.114.96.0/20',
	'197.234.240.0/22',
	'198.41.128.0/17',
	'162.158.0.0/15',
	'104.16.0.0/13',
	'104.24.0.0/14',
	'172.64.0.0/13',
	'131.0.72.0/22',
	'2400:cb00::/32',
	'2606:4700::/32',
	'2803:f800::/32',
	'2405:b500::/32',
	'2405:8100::/32',
	'2a06:98c0::/29',
	'2c0f:f248::/32'
]) {
	const [network, prefix] = cidr.split('/');
	cloudflare.addSubnet(network, Number(prefix), network.includes(':') ? 'ipv6' : 'ipv4');
}

export function normalizeClientIp(headers: Headers, socketAddress: () => string, railway: boolean) {
	const peer = railway ? headers.get('x-real-ip') : null;
	let ip = peer && isIP(peer) ? peer : socketAddress();
	if (peer && isIP(peer) && cloudflare.check(peer, isIP(peer) === 6 ? 'ipv6' : 'ipv4')) {
		const visitor = headers.get('cf-connecting-ip');
		if (visitor && isIP(visitor)) ip = visitor;
	}

	// Auth and anonymous rate limits read these headers directly.
	headers.set('x-real-ip', ip);
	headers.set('x-forwarded-for', ip);
	return ip;
}
