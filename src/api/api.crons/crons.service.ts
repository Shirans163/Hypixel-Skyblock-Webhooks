import cron, { type ScheduledTask } from 'node-cron';
import { database, readUsers } from '../../db/db.repository.ts';
import { triggerWebhook } from '../api.main/main.webhooks.ts';
import type { SBEvents } from '../../types.ts';
import { SkyblockGovernment } from '../api.hypixel/hypixel.api.ts';

// Requests for all webhooks are sent 5 minutes before the event starts.
// If a request is not delivered, 4 more delivery attempts will be made with an exponentially increasing delay between requests (starting at 10 seconds).

export const SB_UNIX_START = 1560275700000;

export const SB_YEAR = 446400000;
export const SB_MONTH = 37200000;
export const SB_DAY = 1200000;

// The day and month indices are shifted down by 1 (0-indexed). This object stores not the dates of the events themselves, but the dates one day prior, for notification purposes.

const uniqueEvents = {
    jerryW: {month: [0], day: [30], perkName: null},
    jerryS: {month: [1], day: [22], perkName: null},
    newYear: {month: [1], day: [27], perkName: null},
    spooky: {month: [9], day: [27], perkName: null},
    zoo: {month: [4, 10], day: [30], perkName: null},
    cult: {month: [...Array(12).keys()], day: [5, 12, 19, 26], perkName: null},
    fishing: {month: [...Array(12).keys()], day: [30], perkName: 'Fishing Festival'},
    extra: {month: [7], day: [20], perkName: 'Extra Event'},
    stock: {month: [0, 1, 2, 3, 7, 8, 9, 10, 11], day: [25], perkName: 'Stock Exchange'},
};

// Helper functions for working with SkyBlock time and sending requests to BullMQ

async function createWebHooks(body: Record<string, string>, targetEvent: SBEvents, date: SBDate): Promise<void> {
    const users = await database.readUsers(undefined, targetEvent);

    console.log(`[CRON] ${targetEvent}: found ${users.length} users`);

    for (const user of users) {
        const eventId = `${targetEvent}:${date.year}:${date.month}:${date.day}:${user.id}`;

        await triggerWebhook(user.endpoint, body, user.user_token, eventId, user.rawIpAddress, user.rawIpFamily);
    };
};

export class SBDate {
    public readonly year: number;
    public readonly month: number;
    public readonly day: number;

    /**
     * @default timestamp Date.now()
     */

    constructor(timestamp: number = Date.now()) {
        const time = timestamp - SB_UNIX_START;
        this.year = Math.floor(time / SB_YEAR);
        this.month = Math.floor(time / SB_MONTH) % 12;
        this.day = Math.floor(time / SB_DAY) % 31;
    };
};

export class SkyblockEventCron {
    private cron = new Map<string, ScheduledTask>();
    private government: SkyblockGovernment | undefined;

    public createEventCron(cronSchedules: string[], type: string, dbEventName: SBEvents, message: string, uniqueEventName?: keyof typeof uniqueEvents): SkyblockEventCron {
        if (cronSchedules.filter((item, index) => cronSchedules.indexOf(item) !== index).length > 0 ) throw new Error('duplicate schedules');

        for (const cronSchedule of cronSchedules) {
            if ( !cron.validate(cronSchedule) ) throw new Error('incorrect cron schedule')

            const task = cron.schedule(cronSchedule, async () => {
                console.log(`[CRON] Executed: ${type}`, new Date().toISOString());
                const date: SBDate = new SBDate();

                if (uniqueEventName === undefined || uniqueEvents[uniqueEventName].perkName === null) {
                    if ( uniqueEventName === undefined || (uniqueEvents[uniqueEventName].month.includes(date.month) && uniqueEvents[uniqueEventName].day.includes(date.day)) ) {
                        await createWebHooks({
                            'type': type,
                            'eventId': `${dbEventName}:${date.year}:${date.month}:${date.day}`,
                            'message': message
                        }, dbEventName, date);
                    };
                } else {
                    if (this.government === undefined) {
                        this.government = await SkyblockGovernment.create();
                    } else {
                        this.government = await this.government.cachedData();
                    };

                    if (this.government && this.government.data.mayor.perks.some((x) => x.name === uniqueEvents[uniqueEventName].perkName) 
                        || (this.government && this.government.data.mayor.minister.perk.minister && this.government.data.mayor.minister.perk.name === uniqueEvents[uniqueEventName].perkName)) {
                        if ( uniqueEvents[uniqueEventName].month.includes(date.month) && uniqueEvents[uniqueEventName].day.includes(date.day) ) {
                            await createWebHooks({
                                'type': type,
                                'eventId': `${dbEventName}:${date.year}:${date.month}:${date.day}`,
                                'message': message
                            }, dbEventName, date);
                        };
                    };
                };
            }, {
                timezone: 'UTC',
                noOverlap: true,
            });

            this.cron.set(cronSchedule, task);
        };

        return this;
    };

    public stopEventCron(): SkyblockEventCron {
        if ( this.cron.size === 0 ) throw new Error('event cron not created')

        for ( const [cronSchedule, task] of this.cron) {
            task.stop();
        };

        return this;
    };

    public startEventCron(): SkyblockEventCron {
        if ( this.cron.size === 0 ) throw new Error('event cron not created')
        
        for ( const [cronSchedule, task] of this.cron) {
            task.start();
        };

        return this;
    };
};

// every hour events

export const darkAuc: SkyblockEventCron = new SkyblockEventCron().createEventCron(['50 * * * *'], 'DARK_AUCTION', 'dark_auction', 'A Dark Auction is starting soon!');

export const jacobCont: SkyblockEventCron = new SkyblockEventCron().createEventCron(['10 * * * *'], 'JACOBS_CONTEST', 'jacobs_farming_contest', 'A Jacob\'s Farming Contest is starting soon!');

// special events

export const jerryWorkshop: SkyblockEventCron = new SkyblockEventCron().createEventCron(['30 * * * *'], 'JERRYS_WORKSHOP', 'jerry_workshop', 'Jerry\'s Workshop is opening soon!', 'jerryW');

export const jerrySeason: SkyblockEventCron = new SkyblockEventCron().createEventCron(['10 * * * *'], 'JERRY_SEASON', 'jerry_season', 'A Season of Jerry is starting soon!', 'jerryS');

export const newYear: SkyblockEventCron = new SkyblockEventCron().createEventCron(['50 * * * *'], 'NEW_YEAR', 'new_year', 'A New Year\'s Celebration is starting soon!', 'newYear');

export const spookyFest: SkyblockEventCron = new SkyblockEventCron().createEventCron(['30 * * * *'], 'SPOOKY_FESTIVAL', 'spooky', 'A Spooky Festival is starting soon!', 'spooky');

export const travZoo: SkyblockEventCron = new SkyblockEventCron().createEventCron(['50 * * * *'], 'ZOO', 'zoo', 'A Traveling Zoo is starting soon!', 'zoo');

export const fallenStar: SkyblockEventCron = new SkyblockEventCron().createEventCron(['10 * * * *', '30 * * * *', '50 * * * *'], 'CULT_OF_THE_FALLEN_STAR', 'f_star', 'Cult of the Fallen Star is starting soon!', 'cult');

// mayor events

export const fishing: SkyblockEventCron = new SkyblockEventCron().createEventCron(['10 * * * *', '30 * * * *', '50 * * * *'], 'FISHING_FESTIVAL', 'fishing', 'A Fishing Festival is starting soon!', 'fishing');

export const extra: SkyblockEventCron = new SkyblockEventCron().createEventCron(['10 * * * *', '30 * * * *', '50 * * * *'], 'EXTRA_EVENT', 'extra', 'A Extra Event is starting soon!', 'extra');

export const stock: SkyblockEventCron = new SkyblockEventCron().createEventCron(['10 * * * *', '30 * * * *', '50 * * * *'], 'STOCK_EXCHANGE', 'stock', 'A Stock Exchange is starting soon!', 'stock');