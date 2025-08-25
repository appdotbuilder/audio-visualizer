import { db } from '../db';
import { audioFilesTable, visualSnapshotsTable } from '../db/schema';
import { type DeleteAudioFileInput } from '../schema';
import { eq } from 'drizzle-orm';
import * as fs from 'fs';
import * as path from 'path';

export const deleteAudioFile = async (input: DeleteAudioFileInput): Promise<boolean> => {
  try {
    // First, check if the audio file exists
    const audioFile = await db.select()
      .from(audioFilesTable)
      .where(eq(audioFilesTable.id, input.id))
      .execute();

    if (audioFile.length === 0) {
      return false; // Audio file not found
    }

    const audioFileRecord = audioFile[0];

    // Get all associated visual snapshots before deletion
    const visualSnapshots = await db.select()
      .from(visualSnapshotsTable)
      .where(eq(visualSnapshotsTable.audio_file_id, input.id))
      .execute();

    // Delete physical visual snapshot files
    for (const snapshot of visualSnapshots) {
      try {
        if (fs.existsSync(snapshot.snapshot_path)) {
          fs.unlinkSync(snapshot.snapshot_path);
        }
      } catch (fileError) {
        console.error(`Failed to delete visual snapshot file ${snapshot.snapshot_path}:`, fileError);
        // Continue with database cleanup even if file deletion fails
      }
    }

    // Delete visual snapshots from database
    if (visualSnapshots.length > 0) {
      await db.delete(visualSnapshotsTable)
        .where(eq(visualSnapshotsTable.audio_file_id, input.id))
        .execute();
    }

    // Delete physical audio file
    try {
      if (fs.existsSync(audioFileRecord.file_path)) {
        fs.unlinkSync(audioFileRecord.file_path);
      }
    } catch (fileError) {
      console.error(`Failed to delete audio file ${audioFileRecord.file_path}:`, fileError);
      // Continue with database cleanup even if file deletion fails
    }

    // Delete audio file record from database
    await db.delete(audioFilesTable)
      .where(eq(audioFilesTable.id, input.id))
      .execute();

    return true; // Deletion successful
  } catch (error) {
    console.error('Audio file deletion failed:', error);
    throw error;
  }
};