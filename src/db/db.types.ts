import type { ColumnType, Generated } from 'kysely';
import { Kysely, sql } from 'kysely';

export interface UsersTable {
    id: Generated<string>,
    telegram_id: string,
    user_token: string,
    endpoint: string,
    created_at: ColumnType<Date, string | undefined, never>,
    verif: Generated<boolean>,
    rawIpAddress: string,
    rawIpFamily: number,
};

export interface SubsTable {
    user_id: string,
    dark_auction: Generated<boolean>,
    jacobs_farming_contest: Generated<boolean>,
    jerry_workshop: Generated<boolean>,
    jerry_season: Generated<boolean>,
    new_year: Generated<boolean>,
    spooky: Generated<boolean>,
    zoo: Generated<boolean>,
    fishing: Generated<boolean>,
    extra: Generated<boolean>,
    stock: Generated<boolean>,
    f_star: Generated<boolean>,
};

export interface Database {
    users: UsersTable,
    subs: SubsTable,
};

export async function up(db: Kysely<Database>): Promise<void> {
    await db.schema
        .createTable('users')
        .ifNotExists()
        .addColumn('id', 'bigserial', (col) => col.primaryKey())
        .addColumn('telegram_id', 'bigint', (col) => col.notNull().unique())
        .addColumn('user_token', 'varchar(255)', (col) => col.notNull().unique())
        .addColumn('endpoint', 'varchar(255)', (col) => col.notNull().unique())
        .addColumn('created_at', 'timestamptz', (col) => col.notNull().defaultTo(sql`now()`))
        .addColumn('verif', 'boolean', (col) => col.notNull().defaultTo(false))
        .addColumn('rawIpAddress', 'varchar', (col) => col.notNull())
        .addColumn('rawIpFamily', 'integer', (col) => col.notNull())
        .execute();

    await db.schema
        .createTable('subs')
        .ifNotExists()
        .addColumn('user_id', 'bigint', (col) => col.notNull().unique().references('users.id').onDelete('restrict'))
        .addColumn('dark_auction', 'boolean', (col) => col.defaultTo(false).notNull())
        .addColumn('jacobs_farming_contest', 'boolean', (col) => col.defaultTo(false).notNull())
        .addColumn('jerry_workshop', 'boolean', (col) => col.defaultTo(false).notNull())
        .addColumn('jerry_season', 'boolean', (col) => col.defaultTo(false).notNull())
        .addColumn('new_year', 'boolean', (col) => col.defaultTo(false).notNull())
        .addColumn('spooky', 'boolean', (col) => col.defaultTo(false).notNull())
        .addColumn('zoo', 'boolean', (col) => col.defaultTo(false).notNull())
        .addColumn('fishing', 'boolean', (col) => col.defaultTo(false).notNull())
        .addColumn('extra', 'boolean', (col) => col.defaultTo(false).notNull())
        .addColumn('stock', 'boolean', (col) => col.defaultTo(false).notNull())
        .addColumn('f_star', 'boolean', (col) => col.defaultTo(false).notNull())
        .execute();
};

export async function down(db: Kysely<Database>): Promise<void> {
    await db.schema.dropTable('subs').execute();
    await db.schema.dropTable('users').execute();
};