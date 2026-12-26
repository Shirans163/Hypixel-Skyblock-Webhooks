import { Queue, Worker } from 'bullmq';
import { Redis } from 'ioredis';
import { AxiosError } from 'axios';
import { sendWebhook } from './main.validator.ts';
import { EndpointIpWebhookError } from './main.lookup.ts';

const queueConnection = new Redis({
    host: 'localhost',
    port: 6379,
});

const workerConnection = new Redis({
    host: 'localhost',
    port: 6379,
    maxRetriesPerRequest: null,
});

const webhookQueue = new Queue('webhooks', {
    connection: queueConnection
});

export async function triggerWebhook(url: string, payload: Record<string, unknown>, token: string, eventId: string, rawIpAddress: string, rawIpFamily: number) {
    await webhookQueue.add('send-event', { url, payload, token, eventId, rawIpAddress, rawIpFamily }, {
        attempts: 5,
        backoff: {
            type: 'exponential',
            delay: 10000,
        },
        removeOnComplete: true,
        removeOnFail: {
            age: 24 * 3600,
            count: 1000,
        },
    });
};

export const worker = new Worker('webhooks', async (job) => {
    const { url, payload, token, eventId, rawIpAddress, rawIpFamily } = job.data;
    console.log(`[WORKER] Processing job ${job.id}`);

    try {
        const response = await sendWebhook(url, payload, token, eventId, rawIpAddress, rawIpFamily);

        if (response.status >= 200 && response.status < 300) {
            console.log(`[WORKER] Delivered job ${job.id}`);
            return response.data;
        };
    } catch (error) {

        if (error instanceof EndpointIpWebhookError) {
            console.error('Error with the endpoint IP address', error)
            return;
        };

        if (error instanceof AxiosError) {
            if (error.response && error.response.status >= 400 && error.response.status < 500 && error.response.status !== 429) {
                console.error(`Critical Error ${error.response.status}, repeats have been canceled.`);
                return;
            } else {
                throw new Error(`Delivery error: ${error.message}`);
            };
        } else {
            console.error(error);
            throw error;
        };        
    };
}, {
    connection: workerConnection,
    concurrency: 10
});

worker.on('ready', () => {
    console.log('[WORKER] Ready');
});

worker.on('error', (error) => {
    console.error('[WORKER] Error:', error);
});