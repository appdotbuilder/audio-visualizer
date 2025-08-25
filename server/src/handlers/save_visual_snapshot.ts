import { db } from '../db';
import { visualSnapshotsTable, audioFilesTable } from '../db/schema';
import { type SaveVisualSnapshotInput, type VisualSnapshot } from '../schema';
import { eq } from 'drizzle-orm';

export const saveVisualSnapshot = async (input: SaveVisualSnapshotInput): Promise<VisualSnapshot> => {
  try {
    // First validate that the associated audio file exists
    const audioFile = await db.select()
      .from(audioFilesTable)
      .where(eq(audioFilesTable.id, input.audio_file_id))
      .limit(1)
      .execute();

    if (audioFile.length === 0) {
      throw new Error(`Audio file with ID ${input.audio_file_id} not found`);
    }

    // Insert visual snapshot record
    const result = await db.insert(visualSnapshotsTable)
      .values({
        audio_file_id: input.audio_file_id,
        snapshot_filename: input.snapshot_filename,
        snapshot_path: input.snapshot_path,
        visual_config: input.visual_config
      })
      .returning()
      .execute();

    const snapshot = result[0];
    return {
      id: snapshot.id,
      audio_file_id: snapshot.audio_file_id,
      snapshot_filename: snapshot.snapshot_filename,
      snapshot_path: snapshot.snapshot_path,
      visual_config: snapshot.visual_config,
      created_at: snapshot.created_at!
    };
  } catch (error) {
    console.error('Visual snapshot creation failed:', error);
    throw error;
  }
};