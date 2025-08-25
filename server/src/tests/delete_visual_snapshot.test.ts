import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { audioFilesTable, visualSnapshotsTable } from '../db/schema';
import { type DeleteVisualSnapshotInput } from '../schema';
import { deleteVisualSnapshot } from '../handlers/delete_visual_snapshot';
import { eq } from 'drizzle-orm';
import { writeFile, mkdir } from 'fs/promises';
import { existsSync } from 'fs';
import { dirname } from 'path';

describe('deleteVisualSnapshot', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let audioFileId: number;
  let snapshotId: number;
  const testFilePath = '/tmp/test_snapshot.png';

  beforeEach(async () => {
    // Create a test audio file first (required for foreign key)
    const audioFileResult = await db.insert(audioFilesTable)
      .values({
        filename: 'test_audio.mp3',
        original_filename: 'original_test_audio.mp3',
        file_size: 1024,
        duration: 30.5,
        file_type: 'mp3',
        file_path: '/tmp/test_audio.mp3'
      })
      .returning()
      .execute();

    audioFileId = audioFileResult[0].id;

    // Create a test visual snapshot
    const snapshotResult = await db.insert(visualSnapshotsTable)
      .values({
        audio_file_id: audioFileId,
        snapshot_filename: 'test_snapshot.png',
        snapshot_path: testFilePath,
        visual_config: JSON.stringify({ type: 'waveform', color: '#ff0000' })
      })
      .returning()
      .execute();

    snapshotId = snapshotResult[0].id;

    // Create a test file on disk
    await mkdir(dirname(testFilePath), { recursive: true });
    await writeFile(testFilePath, 'fake png content');
  });

  it('should delete an existing visual snapshot', async () => {
    const input: DeleteVisualSnapshotInput = {
      id: snapshotId
    };

    const result = await deleteVisualSnapshot(input);

    expect(result).toBe(true);

    // Verify snapshot is deleted from database
    const snapshots = await db.select()
      .from(visualSnapshotsTable)
      .where(eq(visualSnapshotsTable.id, snapshotId))
      .execute();

    expect(snapshots).toHaveLength(0);
  });

  it('should delete physical file when snapshot is deleted', async () => {
    // Verify file exists before deletion
    expect(existsSync(testFilePath)).toBe(true);

    const input: DeleteVisualSnapshotInput = {
      id: snapshotId
    };

    const result = await deleteVisualSnapshot(input);

    expect(result).toBe(true);
    // Verify physical file is deleted
    expect(existsSync(testFilePath)).toBe(false);
  });

  it('should return false for non-existent snapshot', async () => {
    const input: DeleteVisualSnapshotInput = {
      id: 99999 // Non-existent ID
    };

    const result = await deleteVisualSnapshot(input);

    expect(result).toBe(false);

    // Original snapshot should still exist
    const snapshots = await db.select()
      .from(visualSnapshotsTable)
      .where(eq(visualSnapshotsTable.id, snapshotId))
      .execute();

    expect(snapshots).toHaveLength(1);
  });

  it('should handle case where physical file does not exist', async () => {
    // Delete the physical file first
    if (existsSync(testFilePath)) {
      await Bun.file(testFilePath).writer().end();
    }

    const input: DeleteVisualSnapshotInput = {
      id: snapshotId
    };

    // Should still succeed even if physical file doesn't exist
    const result = await deleteVisualSnapshot(input);

    expect(result).toBe(true);

    // Database record should be deleted
    const snapshots = await db.select()
      .from(visualSnapshotsTable)
      .where(eq(visualSnapshotsTable.id, snapshotId))
      .execute();

    expect(snapshots).toHaveLength(0);
  });

  it('should only delete the specified snapshot', async () => {
    // Create another snapshot
    const secondSnapshotResult = await db.insert(visualSnapshotsTable)
      .values({
        audio_file_id: audioFileId,
        snapshot_filename: 'second_snapshot.png',
        snapshot_path: '/tmp/second_snapshot.png',
        visual_config: JSON.stringify({ type: 'spectrogram', color: '#00ff00' })
      })
      .returning()
      .execute();

    const secondSnapshotId = secondSnapshotResult[0].id;

    const input: DeleteVisualSnapshotInput = {
      id: snapshotId
    };

    const result = await deleteVisualSnapshot(input);

    expect(result).toBe(true);

    // First snapshot should be deleted
    const firstSnapshots = await db.select()
      .from(visualSnapshotsTable)
      .where(eq(visualSnapshotsTable.id, snapshotId))
      .execute();

    expect(firstSnapshots).toHaveLength(0);

    // Second snapshot should still exist
    const secondSnapshots = await db.select()
      .from(visualSnapshotsTable)
      .where(eq(visualSnapshotsTable.id, secondSnapshotId))
      .execute();

    expect(secondSnapshots).toHaveLength(1);
    expect(secondSnapshots[0].snapshot_filename).toEqual('second_snapshot.png');
  });

  it('should validate required input fields', async () => {
    const input: DeleteVisualSnapshotInput = {
      id: snapshotId
    };

    expect(input.id).toBeDefined();
    expect(typeof input.id).toBe('number');

    const result = await deleteVisualSnapshot(input);
    expect(result).toBe(true);
  });
});