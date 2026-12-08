import { dbPool } from './db.init.ts';
import crypto from 'node:crypto';
import { type SubsTable, type UsersTable, up } from './db.types.ts';
import { type Selectable, sql} from 'kysely';
import type { SBEvents } from '../types.ts';

export const dbUp = await up(dbPool)

// create user
export async function createUser(db = dbPool, telegramId: string, endpoint: string): Promise<Selectable<UsersTable>[]> {
    return await db
        .insertInto('users')
        .values({
            telegram_id: telegramId,
            user_token: crypto.randomBytes(32).toString('hex'),
            endpoint: endpoint,
        })
        .returningAll()
        .execute();
};

// create subs schema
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

// update subs schema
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

// read users by schemas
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
        .execute();
};

// -=-=-=-=- TRANSACTIONS -=-=-=-=-

export async function fullCreateUser(db = dbPool, telegramId: string, endpoint: string): Promise<string | undefined> {
    return await db.transaction().execute(async (trx) => {
        await sql`SELECT pg_advisory_xact_lock(${telegramId}::bigint)`.execute(trx)

        try {
            const user = await createUser(trx, telegramId, endpoint)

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