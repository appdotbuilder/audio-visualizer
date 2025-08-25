import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { audioFilesTable } from '../db/schema';
import { type GetAudioFilesInput } from '../schema';
import { getAudioFiles } from '../handlers/get_audio_files';
import { eq } from 'drizzle-orm';

// Test data for audio files
const testAudioFiles = [
  {
    filename: 'test1.mp3',
    original_filename: 'original1.mp3',
    file_size: 1024,
    duration: 120.5,
    file_type: 'mp3' as const,
    file_path: '/uploads/test1.mp3'
  },
  {
    filename: 'test2.wav',
    original_filename: 'original2.wav',
    file_size: 2048,
    duration: 240.75,
    file_type: 'wav' as const,
    file_path: '/uploads/test2.wav'
  },
  {
    filename: 'test3.mp3',
    original_filename: 'original3.mp3',
    file_size: 512,
    duration: null, // Not processed yet
    file_type: 'mp3' as const,
    file_path: '/uploads/test3.mp3'
  }
];

describe('getAudioFiles', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array when no audio files exist', async () => {
    const result = await getAudioFiles();

    expect(result).toEqual([]);
  });

  it('should return all audio files with default pagination', async () => {
    // Insert test data
    await db.insert(audioFilesTable).values(testAudioFiles).execute();

    const result = await getAudioFiles();

    expect(result).toHaveLength(3);
    expect(result[0].filename).toBeDefined();
    expect(result[0].original_filename).toBeDefined();
    expect(result[0].file_size).toBeTypeOf('number');
    expect(result[0].file_type).toMatch(/^(mp3|wav)$/);
    expect(result[0].file_path).toBeDefined();
    expect(result[0].created_at).toBeInstanceOf(Date);
    expect(result[0].updated_at).toBeInstanceOf(Date);
    expect(result[0].id).toBeTypeOf('number');
  });

  it('should handle duration field correctly (number or null)', async () => {
    // Insert test data
    await db.insert(audioFilesTable).values(testAudioFiles).execute();

    const result = await getAudioFiles();

    // Find files with and without duration
    const withDuration = result.find(file => file.duration !== null);
    const withoutDuration = result.find(file => file.duration === null);

    expect(withDuration?.duration).toBeTypeOf('number');
    expect(withoutDuration?.duration).toBeNull();
  });

  it('should filter by file type correctly', async () => {
    // Insert test data
    await db.insert(audioFilesTable).values(testAudioFiles).execute();

    const input: GetAudioFilesInput = {
      file_type: 'mp3'
    };

    const result = await getAudioFiles(input);

    expect(result).toHaveLength(2);
    result.forEach(file => {
      expect(file.file_type).toEqual('mp3');
    });
  });

  it('should filter by wav file type', async () => {
    // Insert test data
    await db.insert(audioFilesTable).values(testAudioFiles).execute();

    const input: GetAudioFilesInput = {
      file_type: 'wav'
    };

    const result = await getAudioFiles(input);

    expect(result).toHaveLength(1);
    expect(result[0].file_type).toEqual('wav');
    expect(result[0].filename).toEqual('test2.wav');
  });

  it('should apply custom limit correctly', async () => {
    // Insert test data
    await db.insert(audioFilesTable).values(testAudioFiles).execute();

    const input: GetAudioFilesInput = {
      limit: 2
    };

    const result = await getAudioFiles(input);

    expect(result).toHaveLength(2);
  });

  it('should apply offset correctly', async () => {
    // Insert test data
    await db.insert(audioFilesTable).values(testAudioFiles).execute();

    const input: GetAudioFilesInput = {
      limit: 2,
      offset: 1
    };

    const result = await getAudioFiles(input);

    expect(result).toHaveLength(2);

    // Verify we got different results than the first page
    const firstPageResult = await getAudioFiles({ limit: 2, offset: 0 });
    expect(result[0].id).not.toEqual(firstPageResult[0].id);
  });

  it('should combine filters and pagination', async () => {
    // Insert test data
    await db.insert(audioFilesTable).values(testAudioFiles).execute();

    const input: GetAudioFilesInput = {
      file_type: 'mp3',
      limit: 1,
      offset: 1
    };

    const result = await getAudioFiles(input);

    expect(result).toHaveLength(1);
    expect(result[0].file_type).toEqual('mp3');
    
    // Should be the second MP3 file
    const allMp3Files = await getAudioFiles({ file_type: 'mp3' });
    expect(result[0].id).toEqual(allMp3Files[1].id);
  });

  it('should order by created_at desc (most recent first)', async () => {
    // Insert test data with small delays to ensure different timestamps
    for (let i = 0; i < testAudioFiles.length; i++) {
      await db.insert(audioFilesTable).values([testAudioFiles[i]]).execute();
      // Small delay to ensure different timestamps
      await new Promise(resolve => setTimeout(resolve, 10));
    }

    const result = await getAudioFiles();

    expect(result).toHaveLength(3);
    
    // Verify descending order
    for (let i = 0; i < result.length - 1; i++) {
      expect(result[i].created_at.getTime()).toBeGreaterThanOrEqual(
        result[i + 1].created_at.getTime()
      );
    }
  });

  it('should handle zero results with filters', async () => {
    // Insert only MP3 files
    const mp3Files = testAudioFiles.filter(file => file.file_type === 'mp3');
    await db.insert(audioFilesTable).values(mp3Files).execute();

    // Search for WAV files that don't exist
    const input: GetAudioFilesInput = {
      file_type: 'wav'
    };

    const result = await getAudioFiles(input);

    expect(result).toEqual([]);
  });

  it('should save audio files to database correctly', async () => {
    await db.insert(audioFilesTable).values(testAudioFiles[0]).execute();

    // Verify data was saved correctly
    const savedFiles = await db.select()
      .from(audioFilesTable)
      .where(eq(audioFilesTable.filename, 'test1.mp3'))
      .execute();

    expect(savedFiles).toHaveLength(1);
    expect(savedFiles[0].filename).toEqual('test1.mp3');
    expect(savedFiles[0].original_filename).toEqual('original1.mp3');
    expect(savedFiles[0].file_size).toEqual(1024);
    expect(savedFiles[0].duration).toEqual(120.5);
    expect(savedFiles[0].file_type).toEqual('mp3');
    expect(savedFiles[0].file_path).toEqual('/uploads/test1.mp3');
    expect(savedFiles[0].created_at).toBeInstanceOf(Date);
    expect(savedFiles[0].updated_at).toBeInstanceOf(Date);
  });
});