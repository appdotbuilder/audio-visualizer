import { db } from '../db';
import { visualSnapshotsTable } from '../db/schema';
import { eq } from 'drizzle-orm';
import { type DeleteVisualSnapshotInput } from '../schema';
import { unlink } from 'fs/promises';
import { existsSync } from 'fs';

export const deleteVisualSnapshot = async (input: DeleteVisualSnapshotInput): Promise<boolean> => {
  try {
    // First, get the snapshot to retrieve file path for physical deletion
    const snapshots = await db.select()
      .from(visualSnapshotsTable)
      .where(eq(visualSnapshotsTable.id, input.id))
      .execute();

    if (snapshots.length === 0) {
      return false; // Snapshot not found
    }

    const snapshot = snapshots[0];

    // Delete the record from database
    const result = await db.delete(visualSnapshotsTable)
      .where(eq(visualSnapshotsTable.id, input.id))
      .returning()
      .execute();

    if (result.length === 0) {
      return false; // Deletion failed
    }

    // Delete the physical file if it exists
    try {
      if (existsSync(snapshot.snapshot_path)) {
        await unlink(snapshot.snapshot_path);
      }
    } catch (fileError) {
      // Log file deletion error but don't fail the operation
      // Database record is already deleted at this point
      console.error('Failed to delete physical file:', fileError);
    }

    return true; // Successfully deleted
  } catch (error) {
    console.error('Visual snapshot deletion failed:', error);
    throw error;
  }
};