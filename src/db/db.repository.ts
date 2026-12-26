import { dbPool } from './db.init.ts';
import crypto from 'node:crypto';
import { type SubsTable, type UsersTable, up } from './db.types.ts';
import { type Selectable, sql} from 'kysely';
import type { SBEvents } from '../types.ts';

export const dbUp = await up(dbPool)

export async function createUser(db = dbPool, telegramId: string, endpoint: string, rawIpAddress: string, rawIpFamily: number): Promise<Selectable<UsersTable>[]> {
    return await db
        .insertInto('users')
        .values({
            telegram_id: telegramId,
            user_token: crypto.randomBytes(32).toString('hex'),
            endpoint: endpoint,
            rawIpAddress: rawIpAddress,
            rawIpFamily: rawIpFamily,
        })
        .returningAll()
        .execute();
};

export async function createSubsSchema(db = dbPool, telegramId: string): Promise<Selectable<SubsTable>[]> {
    return await db
        .insertInto('subs')
        .columns(['user_id'])
        .expression((eb) =>
            eb
                .selectFrom('users as u')
                .select('u.id as user_id')
                .where('u.telegram_id', '=', telegramId)
        )
        .returningAll()
        .execute()
};

export async function updateSubsSchema(db = dbPool, targetEvent: SBEvents, telegramId: string): Promise<Selectable<SubsTable>[]> {
    return await db
        .updateTable('subs')
        .set((eb) => ({ [targetEvent]: eb.not(eb.ref(targetEvent)) }))
        .from('users as u')
        .whereRef('u.id', '=', 'subs.user_id')
        .where('u.telegram_id', '=', telegramId)
        .returningAll('subs')
        .execute()
};

export async function readUsers(db = dbPool, targetEvent: SBEvents): Promise<Selectable<UsersTable>[]> {
    return await db
        .selectFrom('users')
        .selectAll('users')
        .innerJoin(
            'subs',
            'users.id',
            'subs.user_id'
        )
        .where(`subs.${targetEvent}`, '=', true)
        .where(`users.verif`, '=', true)
        .execute();
};

export async function readUser(db = dbPool, telegramId: string): Promise<Selectable<UsersTable>[]> {
    return await db
        .selectFrom('users')
        .selectAll('users')
        .where('telegram_id', '=', telegramId)
        .execute();
};

export async function verifUser(db = dbPool, telegramId: string): Promise<Selectable<UsersTable>[]> {
    return await db
        .updateTable('users')
        .set({ verif: true })
        .where('telegram_id', '=', telegramId)
        .returningAll('users')
        .execute()
};

// -=-=-=-=- TRANSACTIONS -=-=-=-=-

export async function fullCreateUser(db = dbPool, telegramId: string, endpoint: string, rawIpAddress: string, rawIpFamily: number): Promise<string | undefined> {
    return await db.transaction().execute(async (trx) => {
        await sql`SELECT pg_advisory_xact_lock(${telegramId}::bigint)`.execute(trx)

        try {
            const user = await createUser(trx, telegramId, endpoint, rawIpAddress, rawIpFamily)

            if (user.length === 0) {
                throw new Error('Failed to create user');
            };

            const subs = await createSubsSchema(trx, telegramId)

            if (subs.length === 0) {
                throw new Error('Failed to create subscription schema');
            };

            return user[0]?.user_token
        } catch (error) {
            console.error(error)
            throw error
        };
    });
};

export async function redefineEndpoint(db = dbPool, telegramId: string, endpoint: string, rawIpAddress: string, rawIpFamily: number): Promise<Selectable<UsersTable>[]> {
    return await db
        .updateTable('users')
        .set({ 
            verif: false, 
            user_token: crypto.randomBytes(32).toString('hex'),
            endpoint: endpoint,
            rawIpAddress: rawIpAddress,
            rawIpFamily: rawIpFamily,  
        })
        .where('telegram_id', '=', telegramId)
        .returningAll('users')
        .execute()
};

export class database {
    private static readUsersPromise: Promise<Selectable<UsersTable>[]> | undefined
    public static cachedData: Selectable<UsersTable>[] | undefined
    
    public static async readUsers(db = dbPool, targetEvent: SBEvents) {
        if (database.cachedData) {
            return database.cachedData
        };

        if (database.readUsersPromise) {
            return database.readUsersPromise
        };

        const promise = (async () => {
            try {
                const res = await database.rawReadUsers(db, targetEvent);
                database.cachedData = res;
                return res
            } finally {
                database.readUsersPromise = undefined
            };
        })();

        database.readUsersPromise = promise;
        return promise;
    };

    public static async rawReadUsers(db = dbPool, targetEvent: SBEvents): Promise<Selectable<UsersTable>[]> {
        return await db
            .selectFrom('users')
            .selectAll('users')
            .innerJoin(
                'subs',
                'users.id',
                'subs.user_id'
            )
            .where(`subs.${targetEvent}`, '=', true)
            .where(`users.verif`, '=', true)
            .execute();
    };

    public static async databaseDeco<T>(func: () => T): Promise<T> {
        database.cachedData = undefined
        return await func()
    };
};