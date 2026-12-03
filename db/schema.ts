import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
export const workspaces = sqliteTable('workspaces', {
  id: text('id').primaryKey(),
  revision: integer('revision').notNull().default(0),
  payload: text('payload').notNull(),
});

export const authLimits = sqliteTable('auth_limits', {
  key: text('key').primaryKey(),
  expiresAt: integer('expires_at').notNull(),
  attempts: integer('attempts').notNull(),
});
