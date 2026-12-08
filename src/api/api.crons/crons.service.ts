import cron from 'node-cron';
import { readUsers } from '../../db/db.repository.ts';
import { triggerWebhook } from '../api.main/api.webhooks.ts';
import type { SBEvents } from '../../types.ts';

// Requests for all webhooks are sent 5 minutes before the event starts.
// If a request is not delivered, 4 more delivery attempts will be made with an exponentially increasing delay between requests (starting at 10 seconds).

const SBUNIXSTART = 1560275700000;

const SBYEAR = 446400000;
const SBMONTH = 37200000;
const SBDAY = 1200000;

// The day and month indices are shifted down by 1. This object stores not the dates of the events themselves, but the dates one day prior, for notification purposes.

const uniqueEvents = {
    jerryW: {month: 0, day: 30},
    jerryS: {month: 1, day: 22},
    newYear: {month: 1, day: 27},
    spooky: {month: 9, day: 27},
    zoo: {month: [4, 10], day: 30},
};

// Helper functions for working with SkyBlock time and sending requests to BullMQ

async function createWebHooks(body: Record<string, string>, targetEvent: SBEvents, date: {'year': number, 'month': number, 'day': number}): Promise<void> {
    const users = await readUsers(undefined, targetEvent);

    for (let user of users) {
        const eventId = `${targetEvent}:${date.year}:${date.month}:${date.day}:${user.id}`;

        await triggerWebhook(user.endpoint, body, user.user_token, eventId)
    };
};

function currentDayAndMonth(time: number): {'year': number, 'month': number, 'day': number} {
    const currentYear = Math.floor(time / SBYEAR);
    const currentMonth = Math.floor(time / SBMONTH) % 12;
    const currentDay = Math.floor(time / SBDAY) % 31;

    return {'year': currentYear, 'month': currentMonth, 'day': currentDay}
};

// every hour event

export const darkAuc = cron.schedule('50 * * * *', async () => {
    const time = new Date().getTime() - SBUNIXSTART;
    const date = currentDayAndMonth(time) 

    await createWebHooks({
        'type': 'DARK_AUCTION',
        'eventId': `dark_auction:${date.year}:${date.month}:${date.day}`,
        'message': 'A Dark Auction is starting soon!'
    }, 'dark_auction', date);
}, {
    timezone: 'UTC',
    noOverlap: true
});

export const jacobCont = cron.schedule('10 * * * *', async () => {
    const time = new Date().getTime() - SBUNIXSTART;
    const date = currentDayAndMonth(time)

    await createWebHooks({
        'type': 'JACOBS_CONTEST',
        'eventId': `jacobs_contest:${date.year}:${date.month}:${date.day}`,
        'message': 'A Jacob\'s Farming Contest is starting soon!'
    }, 'jacobs_farming_contest', date);
}, {
    timezone: 'UTC',
    noOverlap: true
});

// special event

export const jerryWorkshop = cron.schedule('30 * * * *', async () => {
    const time = new Date().getTime() - SBUNIXSTART;
    const date = currentDayAndMonth(time);

    if ( date.month === uniqueEvents.jerryW.month && date.day === uniqueEvents.jerryW.day ) {
        await createWebHooks({
            'type': 'JERRYS_WORKSHOP',
            'eventId': `jerrys_workshop:${date.year}:${date.month}:${date.day}`,
            'message': 'Jerry\'s Workshop is opening soon!'
        }, 'jerry_workshop', date);
    };
}, {
    timezone: 'UTC',
    noOverlap: true
});

export const jerrySeason = cron.schedule('10 * * * *', async () => {
    const time = new Date().getTime() - SBUNIXSTART;
    const date = currentDayAndMonth(time);

    if ( date.month === uniqueEvents.jerryS.month && date.day === uniqueEvents.jerryS.day ) {
        await createWebHooks({
            'type': 'JERRY_SEASON',
            'eventId': `jerry_season:${date.year}:${date.month}:${date.day}`,
            'message': 'A Season of Jerry is starting soon!'
        }, 'jerry_season', date);
    };
}, {
    timezone: 'UTC',
    noOverlap: true
});

export const newYear = cron.schedule('50 * * * *', async () => {
    const time = new Date().getTime() - SBUNIXSTART;
    const date = currentDayAndMonth(time);

    if ( date.month === uniqueEvents.newYear.month && date.day === uniqueEvents.newYear.day ) {
        await createWebHooks({
            'type': 'NEW_YEAR',
            'eventId': `new_year:${date.year}:${date.month}:${date.day}`,
            'message': 'A New Year\'s Celebration is starting soon!'
        }, 'new_year', date);
    };
}, {
    timezone: 'UTC',
    noOverlap: true
});

export const spookyFest = cron.schedule('30 * * * *', async () => {
    const time = new Date().getTime() - SBUNIXSTART;
    const date = currentDayAndMonth(time);

    if ( date.month === uniqueEvents.spooky.month && date.day === uniqueEvents.spooky.day ) {
        await createWebHooks({
            'type': 'SPOOKY',
            'eventId': `spooky:${date.year}:${date.month}:${date.day}`,
            'message': 'A Spooky Festival is starting soon!'
        }, 'spooky', date);
    };
}, {
    timezone: 'UTC',
    noOverlap: true
});

export const travZoo = cron.schedule('50 * * * *', async () => {
    const time = new Date().getTime() - SBUNIXSTART;
    const date = currentDayAndMonth(time);

    if ( uniqueEvents.zoo.month.includes(date.month) && date.day === uniqueEvents.zoo.day ) {
        await createWebHooks({
            'type': 'ZOO',
            'eventId': `zoo:${date.year}:${date.month}:${date.day}`,
            'message': 'A Traveling Zoo is starting soon!'
        }, 'zoo', date);
    };
}, {
    timezone: 'UTC',
    noOverlap: true
});