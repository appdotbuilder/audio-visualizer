import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { audioFilesTable } from '../db/schema';
import { type UpdateAudioMetadataInput } from '../schema';
import { updateAudioMetadata } from '../handlers/update_audio_metadata';
import { eq } from 'drizzle-orm';

// Test data for creating audio files
const testAudioFile = {
  filename: 'test-audio.mp3',
  original_filename: 'original-test.mp3',
  file_size: 1024000,
  duration: null as number | null, // Start with null duration
  file_type: 'mp3' as const,
  file_path: '/uploads/test-audio.mp3'
};

describe('updateAudioMetadata', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should update audio file duration', async () => {
    // Create a test audio file first
    const createResult = await db.insert(audioFilesTable)
      .values(testAudioFile)
      .returning()
      .execute();

    const audioFileId = createResult[0].id;

    // Update the duration
    const updateInput: UpdateAudioMetadataInput = {
      id: audioFileId,
      duration: 180.5 // 3 minutes and 30 seconds
    };

    const result = await updateAudioMetadata(updateInput);

    // Verify the result
    expect(result).toBeDefined();
    expect(result!.id).toEqual(audioFileId);
    expect(result!.duration).toEqual(180.5);
    expect(typeof result!.duration).toBe('number');
    expect(result!.filename).toEqual('test-audio.mp3');
    expect(result!.updated_at).toBeInstanceOf(Date);

    // Verify the original created_at timestamp is preserved
    expect(result!.created_at).toEqual(createResult[0].created_at);
  });

  it('should save updated duration to database', async () => {
    // Create a test audio file
    const createResult = await db.insert(audioFilesTable)
      .values(testAudioFile)
      .returning()
      .execute();

    const audioFileId = createResult[0].id;

    // Update the duration
    const updateInput: UpdateAudioMetadataInput = {
      id: audioFileId,
      duration: 240.75
    };

    await updateAudioMetadata(updateInput);

    // Query the database directly to verify the update
    const updatedFiles = await db.select()
      .from(audioFilesTable)
      .where(eq(audioFilesTable.id, audioFileId))
      .execute();

    expect(updatedFiles).toHaveLength(1);
    expect(updatedFiles[0].duration).toEqual(240.75);
    expect(updatedFiles[0].updated_at).toBeInstanceOf(Date);
    expect(updatedFiles[0].updated_at > createResult[0].updated_at).toBe(true);
  });

  it('should handle updating audio file without duration field', async () => {
    // Create a test audio file with existing duration
    const createResult = await db.insert(audioFilesTable)
      .values({
        ...testAudioFile,
        duration: 120.5 // Start with existing duration
      })
      .returning()
      .execute();

    const audioFileId = createResult[0].id;

    // Update without specifying duration (only updated_at should change)
    const updateInput: UpdateAudioMetadataInput = {
      id: audioFileId
      // duration is optional and not provided
    };

    const result = await updateAudioMetadata(updateInput);

    // Verify the result preserves existing duration
    expect(result).toBeDefined();
    expect(result!.id).toEqual(audioFileId);
    expect(result!.duration).toEqual(120.5); // Original duration preserved
    expect(result!.updated_at).toBeInstanceOf(Date);
    expect(result!.updated_at > createResult[0].updated_at).toBe(true);
  });

  it('should return null for non-existent audio file', async () => {
    const updateInput: UpdateAudioMetadataInput = {
      id: 99999, // Non-existent ID
      duration: 150.0
    };

    const result = await updateAudioMetadata(updateInput);

    expect(result).toBeNull();
  });

  it('should handle updating from null to valid duration', async () => {
    // Create audio file with null duration
    const createResult = await db.insert(audioFilesTable)
      .values(testAudioFile)
      .returning()
      .execute();

    const audioFileId = createResult[0].id;

    // Update to set duration for the first time
    const updateInput: UpdateAudioMetadataInput = {
      id: audioFileId,
      duration: 95.25
    };

    const result = await updateAudioMetadata(updateInput);

    expect(result).toBeDefined();
    expect(result!.duration).toEqual(95.25);
    expect(typeof result!.duration).toBe('number');

    // Verify in database
    const dbResult = await db.select()
      .from(audioFilesTable)
      .where(eq(audioFilesTable.id, audioFileId))
      .execute();

    expect(dbResult[0].duration).toEqual(95.25);
  });

  it('should preserve all other fields during update', async () => {
    // Create a test audio file
    const createResult = await db.insert(audioFilesTable)
      .values(testAudioFile)
      .returning()
      .execute();

    const audioFileId = createResult[0].id;
    const originalCreatedAt = createResult[0].created_at;

    // Update only duration
    const updateInput: UpdateAudioMetadataInput = {
      id: audioFileId,
      duration: 200.0
    };

    const result = await updateAudioMetadata(updateInput);

    // Verify all original fields are preserved except duration and updated_at
    expect(result).toBeDefined();
    expect(result!.filename).toEqual(testAudioFile.filename);
    expect(result!.original_filename).toEqual(testAudioFile.original_filename);
    expect(result!.file_size).toEqual(testAudioFile.file_size);
    expect(result!.file_type).toEqual(testAudioFile.file_type);
    expect(result!.file_path).toEqual(testAudioFile.file_path);
    expect(result!.created_at).toEqual(originalCreatedAt);
    expect(result!.duration).toEqual(200.0);
    expect(result!.updated_at > originalCreatedAt).toBe(true);
  });
});