// https://orm.drizzle.team/docs/connect-expo-sqlite — migrations embutidas no app (driver 'expo').
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'sqlite',
  driver: 'expo',
});
