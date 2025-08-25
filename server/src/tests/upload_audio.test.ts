import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { audioFilesTable } from '../db/schema';
import { type UploadAudioInput } from '../schema';
import { uploadAudio } from '../handlers/upload_audio';
import { eq } from 'drizzle-orm';

// Test input for MP3 file
const testInputMp3: UploadAudioInput = {
  filename: 'test_audio.mp3',
  original_filename: 'Original Test Song.mp3',
  file_size: 5242880, // 5MB
  file_type: 'mp3',
  file_path: '/uploads/audio/test_audio.mp3'
};

// Test input for WAV file
const testInputWav: UploadAudioInput = {
  filename: 'test_audio.wav',
  original_filename: 'High Quality Recording.wav',
  file_size: 52428800, // 50MB
  file_type: 'wav',
  file_path: '/uploads/audio/test_audio.wav'
};

describe('uploadAudio', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should upload MP3 audio file metadata', async () => {
    const result = await uploadAudio(testInputMp3);

    // Verify returned audio file data
    expect(result.filename).toEqual('test_audio.mp3');
    expect(result.original_filename).toEqual('Original Test Song.mp3');
    expect(result.file_size).toEqual(5242880);
    expect(result.file_type).toEqual('mp3');
    expect(result.file_path).toEqual('/uploads/audio/test_audio.mp3');
    expect(result.duration).toBeNull(); // Should be null initially
    expect(result.id).toBeDefined();
    expect(typeof result.id).toBe('number');
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should upload WAV audio file metadata', async () => {
    const result = await uploadAudio(testInputWav);

    // Verify returned audio file data
    expect(result.filename).toEqual('test_audio.wav');
    expect(result.original_filename).toEqual('High Quality Recording.wav');
    expect(result.file_size).toEqual(52428800);
    expect(result.file_type).toEqual('wav');
    expect(result.file_path).toEqual('/uploads/audio/test_audio.wav');
    expect(result.duration).toBeNull(); // Should be null initially
    expect(result.id).toBeDefined();
    expect(typeof result.id).toBe('number');
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save audio file metadata to database', async () => {
    const result = await uploadAudio(testInputMp3);

    // Query the database to verify the record was saved
    const audioFiles = await db.select()
      .from(audioFilesTable)
      .where(eq(audioFilesTable.id, result.id))
      .execute();

    expect(audioFiles).toHaveLength(1);
    
    const savedFile = audioFiles[0];
    expect(savedFile.filename).toEqual('test_audio.mp3');
    expect(savedFile.original_filename).toEqual('Original Test Song.mp3');
    expect(savedFile.file_size).toEqual(5242880);
    expect(savedFile.file_type).toEqual('mp3');
    expect(savedFile.file_path).toEqual('/uploads/audio/test_audio.mp3');
    expect(savedFile.duration).toBeNull();
    expect(savedFile.created_at).toBeInstanceOf(Date);
    expect(savedFile.updated_at).toBeInstanceOf(Date);
  });

  it('should handle multiple file uploads', async () => {
    // Upload multiple different files
    const result1 = await uploadAudio(testInputMp3);
    const result2 = await uploadAudio(testInputWav);

    // Verify they have different IDs
    expect(result1.id).not.toEqual(result2.id);

    // Verify both were saved to database
    const allFiles = await db.select()
      .from(audioFilesTable)
      .execute();

    expect(allFiles).toHaveLength(2);

    // Verify file types are correctly stored
    const mp3File = allFiles.find(f => f.file_type === 'mp3');
    const wavFile = allFiles.find(f => f.file_type === 'wav');

    expect(mp3File).toBeDefined();
    expect(wavFile).toBeDefined();
    expect(mp3File!.filename).toEqual('test_audio.mp3');
    expect(wavFile!.filename).toEqual('test_audio.wav');
  });

  it('should handle files with special characters in filename', async () => {
    const specialInput: UploadAudioInput = {
      filename: 'special_chars_äöü_éàê_音樂.mp3',
      original_filename: 'Special Chars - äöü éàê 音樂 Song!.mp3',
      file_size: 1024000,
      file_type: 'mp3',
      file_path: '/uploads/audio/special_chars_äöü_éàê_音樂.mp3'
    };

    const result = await uploadAudio(specialInput);

    expect(result.filename).toEqual('special_chars_äöü_éàê_音樂.mp3');
    expect(result.original_filename).toEqual('Special Chars - äöü éàê 音樂 Song!.mp3');
    
    // Verify it was saved correctly to database
    const savedFiles = await db.select()
      .from(audioFilesTable)
      .where(eq(audioFilesTable.id, result.id))
      .execute();

    expect(savedFiles).toHaveLength(1);
    expect(savedFiles[0].filename).toEqual('special_chars_äöü_éàê_音樂.mp3');
    expect(savedFiles[0].original_filename).toEqual('Special Chars - äöü éàê 音樂 Song!.mp3');
  });

  it('should handle large file sizes', async () => {
    const largeFileInput: UploadAudioInput = {
      filename: 'large_file.wav',
      original_filename: 'Very Large Audio File.wav',
      file_size: 1073741824, // 1GB
      file_type: 'wav',
      file_path: '/uploads/audio/large_file.wav'
    };

    const result = await uploadAudio(largeFileInput);

    expect(result.file_size).toEqual(1073741824);
    expect(typeof result.file_size).toBe('number');

    // Verify database storage
    const savedFiles = await db.select()
      .from(audioFilesTable)
      .where(eq(audioFilesTable.id, result.id))
      .execute();

    expect(savedFiles[0].file_size).toEqual(1073741824);
  });
});