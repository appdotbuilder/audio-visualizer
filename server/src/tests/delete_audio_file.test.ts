import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { audioFilesTable, visualSnapshotsTable } from '../db/schema';
import { type DeleteAudioFileInput, type UploadAudioInput, type SaveVisualSnapshotInput } from '../schema';
import { deleteAudioFile } from '../handlers/delete_audio_file';
import { eq } from 'drizzle-orm';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

// Test data
const testAudioInput: UploadAudioInput = {
  filename: 'test_audio.mp3',
  original_filename: 'original_test.mp3',
  file_size: 1024000,
  file_type: 'mp3',
  file_path: path.join(os.tmpdir(), 'test_audio.mp3')
};

const testVisualSnapshotInput: SaveVisualSnapshotInput = {
  audio_file_id: 1, // Will be updated with actual ID
  snapshot_filename: 'test_snapshot.png',
  snapshot_path: path.join(os.tmpdir(), 'test_snapshot.png'),
  visual_config: JSON.stringify({ waveform: true, color: 'blue' })
};

describe('deleteAudioFile', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  // Helper function to create test audio file
  const createTestAudioFile = async () => {
    const result = await db.insert(audioFilesTable)
      .values({
        filename: testAudioInput.filename,
        original_filename: testAudioInput.original_filename,
        file_size: testAudioInput.file_size,
        duration: 120.5,
        file_type: testAudioInput.file_type,
        file_path: testAudioInput.file_path
      })
      .returning()
      .execute();

    return result[0];
  };

  // Helper function to create test visual snapshot
  const createTestVisualSnapshot = async (audioFileId: number) => {
    const result = await db.insert(visualSnapshotsTable)
      .values({
        audio_file_id: audioFileId,
        snapshot_filename: testVisualSnapshotInput.snapshot_filename,
        snapshot_path: testVisualSnapshotInput.snapshot_path,
        visual_config: testVisualSnapshotInput.visual_config
      })
      .returning()
      .execute();

    return result[0];
  };

  // Helper function to create physical test files
  const createPhysicalTestFiles = (audioFilePath: string, snapshotPath?: string) => {
    // Create test audio file
    fs.writeFileSync(audioFilePath, 'fake audio content');
    
    // Create test snapshot file if path provided
    if (snapshotPath) {
      fs.writeFileSync(snapshotPath, 'fake image content');
    }
  };

  // Helper function to cleanup test files
  const cleanupTestFiles = (audioFilePath: string, snapshotPath?: string) => {
    try {
      if (fs.existsSync(audioFilePath)) {
        fs.unlinkSync(audioFilePath);
      }
      if (snapshotPath && fs.existsSync(snapshotPath)) {
        fs.unlinkSync(snapshotPath);
      }
    } catch (error) {
      // Ignore cleanup errors
    }
  };

  it('should delete audio file and return true', async () => {
    const audioFile = await createTestAudioFile();
    
    // Create physical test file
    createPhysicalTestFiles(audioFile.file_path);

    const input: DeleteAudioFileInput = { id: audioFile.id };
    const result = await deleteAudioFile(input);

    expect(result).toBe(true);

    // Verify audio file is deleted from database
    const deletedAudioFiles = await db.select()
      .from(audioFilesTable)
      .where(eq(audioFilesTable.id, audioFile.id))
      .execute();

    expect(deletedAudioFiles).toHaveLength(0);

    // Verify physical file is deleted
    expect(fs.existsSync(audioFile.file_path)).toBe(false);

    // Cleanup any remaining files
    cleanupTestFiles(audioFile.file_path);
  });

  it('should return false when audio file does not exist', async () => {
    const input: DeleteAudioFileInput = { id: 999 };
    const result = await deleteAudioFile(input);

    expect(result).toBe(false);
  });

  it('should delete audio file and all associated visual snapshots', async () => {
    const audioFile = await createTestAudioFile();
    const snapshot1 = await createTestVisualSnapshot(audioFile.id);
    const snapshot2 = await createTestVisualSnapshot(audioFile.id);

    // Create physical test files
    const snapshot1Path = path.join(os.tmpdir(), 'test_snapshot1.png');
    const snapshot2Path = path.join(os.tmpdir(), 'test_snapshot2.png');
    
    // Update snapshot paths in database
    await db.update(visualSnapshotsTable)
      .set({ snapshot_path: snapshot1Path })
      .where(eq(visualSnapshotsTable.id, snapshot1.id))
      .execute();
    
    await db.update(visualSnapshotsTable)
      .set({ snapshot_path: snapshot2Path })
      .where(eq(visualSnapshotsTable.id, snapshot2.id))
      .execute();

    createPhysicalTestFiles(audioFile.file_path, snapshot1Path);
    createPhysicalTestFiles(audioFile.file_path, snapshot2Path);

    const input: DeleteAudioFileInput = { id: audioFile.id };
    const result = await deleteAudioFile(input);

    expect(result).toBe(true);

    // Verify all visual snapshots are deleted from database
    const remainingSnapshots = await db.select()
      .from(visualSnapshotsTable)
      .where(eq(visualSnapshotsTable.audio_file_id, audioFile.id))
      .execute();

    expect(remainingSnapshots).toHaveLength(0);

    // Verify physical snapshot files are deleted
    expect(fs.existsSync(snapshot1Path)).toBe(false);
    expect(fs.existsSync(snapshot2Path)).toBe(false);

    // Cleanup any remaining files
    cleanupTestFiles(audioFile.file_path, snapshot1Path);
    cleanupTestFiles(audioFile.file_path, snapshot2Path);
  });

  it('should handle case when physical files do not exist', async () => {
    const audioFile = await createTestAudioFile();
    const snapshot = await createTestVisualSnapshot(audioFile.id);

    // Don't create physical files - they don't exist
    
    const input: DeleteAudioFileInput = { id: audioFile.id };
    const result = await deleteAudioFile(input);

    expect(result).toBe(true);

    // Verify database records are still deleted
    const deletedAudioFiles = await db.select()
      .from(audioFilesTable)
      .where(eq(audioFilesTable.id, audioFile.id))
      .execute();

    expect(deletedAudioFiles).toHaveLength(0);

    const deletedSnapshots = await db.select()
      .from(visualSnapshotsTable)
      .where(eq(visualSnapshotsTable.audio_file_id, audioFile.id))
      .execute();

    expect(deletedSnapshots).toHaveLength(0);
  });

  it('should delete database records even if physical file deletion fails', async () => {
    const audioFile = await createTestAudioFile();
    
    // Use a path that would cause permission issues (but don't actually create the file)
    const problematicPath = '/root/readonly_file.mp3';
    
    // Update the file path to problematic one
    await db.update(audioFilesTable)
      .set({ file_path: problematicPath })
      .where(eq(audioFilesTable.id, audioFile.id))
      .execute();

    const input: DeleteAudioFileInput = { id: audioFile.id };
    const result = await deleteAudioFile(input);

    expect(result).toBe(true);

    // Verify database record is still deleted despite file deletion failure
    const deletedAudioFiles = await db.select()
      .from(audioFilesTable)
      .where(eq(audioFilesTable.id, audioFile.id))
      .execute();

    expect(deletedAudioFiles).toHaveLength(0);
  });

  it('should handle audio file without visual snapshots', async () => {
    const audioFile = await createTestAudioFile();
    
    // Create physical test file
    createPhysicalTestFiles(audioFile.file_path);

    const input: DeleteAudioFileInput = { id: audioFile.id };
    const result = await deleteAudioFile(input);

    expect(result).toBe(true);

    // Verify audio file is deleted from database
    const deletedAudioFiles = await db.select()
      .from(audioFilesTable)
      .where(eq(audioFilesTable.id, audioFile.id))
      .execute();

    expect(deletedAudioFiles).toHaveLength(0);

    // Cleanup any remaining files
    cleanupTestFiles(audioFile.file_path);
  });

  it('should validate input ID is a number', async () => {
    const audioFile = await createTestAudioFile();
    createPhysicalTestFiles(audioFile.file_path);

    const input: DeleteAudioFileInput = { id: audioFile.id };
    
    // Verify the input ID is properly typed
    expect(typeof input.id).toBe('number');
    
    const result = await deleteAudioFile(input);
    expect(result).toBe(true);

    // Cleanup any remaining files
    cleanupTestFiles(audioFile.file_path);
  });
});