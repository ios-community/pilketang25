import { drizzle } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';
import * as schema from './schema';

const connectionUri =
  process.env.DATABASE_URL || 'mysql://pilketang_user:password123@localhost:3306/pilketang25';

export const connectionPool = mysql.createPool({
  uri: connectionUri,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

export const db = drizzle(connectionPool, { schema, mode: 'default' });
export type Database = typeof db;

export * from './schema';
