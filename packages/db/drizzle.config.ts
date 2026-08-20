import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './src/schema/index.ts',
  out: './drizzle',
  dialect: 'mysql',
  dbCredentials: {
    url:
      process.env.DATABASE_URL || 'mysql://pilketang_user:password123@localhost:3306/pilketang25',
  },
  verbose: true,
  strict: true,
});
