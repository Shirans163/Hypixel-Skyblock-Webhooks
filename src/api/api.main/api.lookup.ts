import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import ipaddr from 'ipaddr.js';

export class EndpointIpWebhookError extends Error {}

export async function resolvePublicHost(hostname: string) {

    if (isIP(hostname.replace(/^\[|\]$/g, ''))) {
        throw new EndpointIpWebhookError;
    };

    const addresses = await lookup(hostname, { all: true });

    if (addresses.length === 0) {
        throw new EndpointIpWebhookError;
    };

    for (const { address } of addresses) {
        try {
            const ip = ipaddr.process(address);

            if (ip.range() !== 'unicast') {
                throw new EndpointIpWebhookError;
            }
        } catch {
            throw new EndpointIpWebhookError;
        };
    };

    return addresses;
};