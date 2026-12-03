import { sqliteTable, text, integer, blob } from 'drizzle-orm/sqlite-core';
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

export const assetPhotos = sqliteTable('asset_photos', {
  id: text('id').primaryKey(),
  contentType: text('content_type').notNull(),
  content: blob('content', {mode:'buffer'}).notNull(),
});
