import { db } from '../db';
import { audioFilesTable } from '../db/schema';
import { type UploadAudioInput, type AudioFile } from '../schema';

export const uploadAudio = async (input: UploadAudioInput): Promise<AudioFile> => {
  try {
    // Insert audio file record
    const result = await db.insert(audioFilesTable)
      .values({
        filename: input.filename,
        original_filename: input.original_filename,
        file_size: input.file_size,
        duration: null, // Will be populated after audio processing
        file_type: input.file_type,
        file_path: input.file_path
      })
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Audio file upload failed:', error);
    throw error;
  }
};