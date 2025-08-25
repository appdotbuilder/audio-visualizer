import { db } from '../db';
import { visualSnapshotsTable } from '../db/schema';
import { eq } from 'drizzle-orm';
import { type GetVisualSnapshotsByAudioIdInput, type VisualSnapshot } from '../schema';

export const getVisualSnapshotsByAudioId = async (input: GetVisualSnapshotsByAudioIdInput): Promise<VisualSnapshot[]> => {
  try {
    const results = await db.select()
      .from(visualSnapshotsTable)
      .where(eq(visualSnapshotsTable.audio_file_id, input.audio_file_id))
      .execute();

    return results;
  } catch (error) {
    console.error('Failed to get visual snapshots by audio ID:', error);
    throw error;
  }
};