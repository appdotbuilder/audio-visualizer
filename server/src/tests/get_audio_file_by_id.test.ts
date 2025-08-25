import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { audioFilesTable } from '../db/schema';
import { type GetAudioFileByIdInput } from '../schema';
import { getAudioFileById } from '../handlers/get_audio_file_by_id';
import { eq } from 'drizzle-orm';

describe('getAudioFileById', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return audio file when ID exists', async () => {
    // Insert test audio file directly into database
    const insertResult = await db.insert(audioFilesTable)
      .values({
        filename: 'test_audio.mp3',
        original_filename: 'My Test Audio.mp3',
        file_size: 2048576,
        duration: null,
        file_type: 'mp3',
        file_path: '/uploads/audio/test_audio.mp3'
      })
      .returning()
      .execute();

    const createdAudio = insertResult[0];
    
    const input: GetAudioFileByIdInput = {
      id: createdAudio.id
    };

    const result = await getAudioFileById(input);

    expect(result).not.toBeNull();
    expect(result!.id).toEqual(createdAudio.id);
    expect(result!.filename).toEqual('test_audio.mp3');
    expect(result!.original_filename).toEqual('My Test Audio.mp3');
    expect(result!.file_size).toEqual(2048576);
    expect(result!.file_type).toEqual('mp3');
    expect(result!.file_path).toEqual('/uploads/audio/test_audio.mp3');
    expect(result!.duration).toBeNull();
    expect(result!.created_at).toBeInstanceOf(Date);
    expect(result!.updated_at).toBeInstanceOf(Date);
  });

  it('should return null when audio file does not exist', async () => {
    const input: GetAudioFileByIdInput = {
      id: 99999 // Non-existent ID
    };

    const result = await getAudioFileById(input);

    expect(result).toBeNull();
  });

  it('should handle audio file with duration correctly', async () => {
    // Insert audio file with duration
    const insertResult = await db.insert(audioFilesTable)
      .values({
        filename: 'test_audio.wav',
        original_filename: 'My Test Audio.wav',
        file_size: 8192000,
        duration: 180.5, // Real value that will be stored as string
        file_type: 'wav',
        file_path: '/uploads/audio/test_audio.wav'
      })
      .returning()
      .execute();

    const createdAudio = insertResult[0];

    const input: GetAudioFileByIdInput = {
      id: createdAudio.id
    };

    const result = await getAudioFileById(input);

    expect(result).not.toBeNull();
    expect(result!.duration).toEqual(180.5);
    expect(typeof result!.duration).toBe('number');
    expect(result!.file_type).toEqual('wav');
  });

  it('should return correct audio file when multiple exist', async () => {
    // Create multiple audio files
    const insertResults = await db.insert(audioFilesTable)
      .values([
        {
          filename: 'audio1.mp3',
          original_filename: 'First Audio.mp3',
          file_size: 1024000,
          duration: null,
          file_type: 'mp3',
          file_path: '/uploads/audio/audio1.mp3'
        },
        {
          filename: 'audio2.wav',
          original_filename: 'Second Audio.wav',
          file_size: 2048000,
          duration: 120.0,
          file_type: 'wav',
          file_path: '/uploads/audio/audio2.wav'
        }
      ])
      .returning()
      .execute();

    const audio1 = insertResults[0];
    const audio2 = insertResults[1];
    
    // Test retrieving first audio file
    const result1 = await getAudioFileById({ id: audio1.id });

    expect(result1).not.toBeNull();
    expect(result1!.id).toEqual(audio1.id);
    expect(result1!.filename).toEqual('audio1.mp3');
    expect(result1!.file_type).toEqual('mp3');
    expect(result1!.duration).toBeNull();

    // Test retrieving second audio file
    const result2 = await getAudioFileById({ id: audio2.id });

    expect(result2).not.toBeNull();
    expect(result2!.id).toEqual(audio2.id);
    expect(result2!.filename).toEqual('audio2.wav');
    expect(result2!.file_type).toEqual('wav');
    expect(result2!.duration).toEqual(120.0);
    expect(typeof result2!.duration).toBe('number');
  });

  it('should verify data persists correctly in database', async () => {
    // Insert test audio file
    const insertResult = await db.insert(audioFilesTable)
      .values({
        filename: 'persistence_test.mp3',
        original_filename: 'Persistence Test.mp3',
        file_size: 5120000,
        duration: 240.75,
        file_type: 'mp3',
        file_path: '/uploads/audio/persistence_test.mp3'
      })
      .returning()
      .execute();

    const createdAudio = insertResult[0];
    
    // Retrieve using handler
    const result = await getAudioFileById({ id: createdAudio.id });

    // Verify directly in database matches handler result
    const dbResults = await db.select()
      .from(audioFilesTable)
      .where(eq(audioFilesTable.id, createdAudio.id))
      .execute();

    expect(dbResults).toHaveLength(1);
    const dbAudio = dbResults[0];
    
    expect(result!.id).toEqual(dbAudio.id);
    expect(result!.filename).toEqual(dbAudio.filename);
    expect(result!.original_filename).toEqual(dbAudio.original_filename);
    expect(result!.file_size).toEqual(dbAudio.file_size);
    expect(result!.file_type).toEqual(dbAudio.file_type);
    expect(result!.file_path).toEqual(dbAudio.file_path);
    expect(result!.duration).toEqual(240.75); // Handler converts to number
    expect(typeof result!.duration).toBe('number');
    expect(result!.created_at).toBeInstanceOf(Date);
    expect(result!.updated_at).toBeInstanceOf(Date);
  });

  it('should handle zero as valid ID', async () => {
    // Test edge case where ID is 0 (though serial typically starts at 1)
    const result = await getAudioFileById({ id: 0 });

    expect(result).toBeNull();
  });

  it('should handle negative ID gracefully', async () => {
    // Test edge case with negative ID
    const result = await getAudioFileById({ id: -1 });

    expect(result).toBeNull();
  });
});