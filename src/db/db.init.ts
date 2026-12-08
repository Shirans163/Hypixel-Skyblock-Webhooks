import type { Database } from './db.types.js';
import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';

export const dbPool = new Kysely<Database>({
    dialect: new PostgresDialect({
        pool: new Pool({
            host: process.env.DB_HOST,
            port: Number(process.env.DB_PORT),
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
            database: process.env.DB_DATABASE,
        })
    }),
});