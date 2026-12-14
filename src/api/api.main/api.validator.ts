import https from 'node:https';
import axios from 'axios';
import { EndpointIpWebhookError, resolvePublicHost } from './api.lookup.ts';
import crypto from 'node:crypto';

export async function sendWebhook(urlString: string, payload: Record<string, unknown>, token: string, eventId: string) {
    const url = new URL(urlString);

    if (url.protocol !== 'https:') {
        throw new EndpointIpWebhookError;
    };

    if (url.username || url.password) {
        throw new EndpointIpWebhookError;
    };

    if (url.port && url.port !== '443') {
        throw new EndpointIpWebhookError;
    };

    const addresses = await resolvePublicHost(url.hostname);
    const selectedAddress = addresses[0];

    const blockedIpsRaw: string = String(process.env.BLOCKED_IPS)

    if (blockedIpsRaw && blockedIpsRaw.length > 0) {
        const blockedIps = blockedIpsRaw.split(',')
        for (const ip of blockedIps) {
            if (ip === selectedAddress?.address) {
                throw new EndpointIpWebhookError
            };
        };
    };

    const agent = new https.Agent({
        keepAlive: false,

        lookup: (_hostname, options, callback) => {
            if (options.all) {
                callback(null, [selectedAddress!]);
            } else {
                callback(
                    null,
                    selectedAddress!.address,
                    selectedAddress!.family,
                );
            };
        },
    });

    const body = JSON.stringify(payload);
    const timestamp = Date.now();

    const signedData = `${timestamp}.${eventId}.${body}`;

    const signature = crypto
        .createHmac('sha256', token)
        .update(signedData)
        .digest('hex');

    try {
        return await axios.post(url.href, body, {
            httpsAgent: agent,
            proxy: false,

            maxRedirects: 0,
            timeout: 5000,

            maxBodyLength: 64 * 1024,
            maxContentLength: 64 * 1024,

            headers: {
                'Content-Type': 'application/json',
                'X-Webhook-Timestamp': timestamp.toString(),
                'X-Webhook-Event-Id': eventId,
                'X-Webhook-Signature': signature,
            },
        });
    } finally {
        agent.destroy();
    };
};