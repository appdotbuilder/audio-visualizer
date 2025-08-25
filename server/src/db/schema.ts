import { serial, text, pgTable, timestamp, integer, real, pgEnum, varchar } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Enum for audio file types
export const audioFileTypeEnum = pgEnum('audio_file_type', ['mp3', 'wav']);

// Audio files table
export const audioFilesTable = pgTable('audio_files', {
  id: serial('id').primaryKey(),
  filename: varchar('filename', { length: 255 }).notNull(),
  original_filename: varchar('original_filename', { length: 255 }).notNull(),
  file_size: integer('file_size').notNull(), // File size in bytes
  duration: real('duration'), // Duration in seconds, nullable if not processed yet
  file_type: audioFileTypeEnum('file_type').notNull(),
  file_path: text('file_path').notNull(), // Path to stored file
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
});

// Visual snapshots table
export const visualSnapshotsTable = pgTable('visual_snapshots', {
  id: serial('id').primaryKey(),
  audio_file_id: integer('audio_file_id').notNull(),
  snapshot_filename: varchar('snapshot_filename', { length: 255 }).notNull(),
  snapshot_path: text('snapshot_path').notNull(), // Path to stored PNG image
  visual_config: text('visual_config').notNull(), // JSON string containing visual generation parameters
  created_at: timestamp('created_at').defaultNow().notNull()
});

// Relations
export const audioFilesRelations = relations(audioFilesTable, ({ many }) => ({
  visualSnapshots: many(visualSnapshotsTable),
}));

export const visualSnapshotsRelations = relations(visualSnapshotsTable, ({ one }) => ({
  audioFile: one(audioFilesTable, {
    fields: [visualSnapshotsTable.audio_file_id],
    references: [audioFilesTable.id],
  }),
}));

// TypeScript types for the table schemas
export type AudioFile = typeof audioFilesTable.$inferSelect; // For SELECT operations
export type NewAudioFile = typeof audioFilesTable.$inferInsert; // For INSERT operations

export type VisualSnapshot = typeof visualSnapshotsTable.$inferSelect; // For SELECT operations
export type NewVisualSnapshot = typeof visualSnapshotsTable.$inferInsert; // For INSERT operations

// Important: Export all tables and relations for proper query building
export const tables = {
  audioFiles: audioFilesTable,
  visualSnapshots: visualSnapshotsTable
};