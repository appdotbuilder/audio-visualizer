import { db } from '../db';
import { audioFilesTable } from '../db/schema';
import { type GetAudioFilesInput, type AudioFile } from '../schema';
import { eq, desc } from 'drizzle-orm';

export const getAudioFiles = async (input?: GetAudioFilesInput): Promise<AudioFile[]> => {
  try {
    // Apply defaults for pagination if not provided
    const limit = input?.limit ?? 50;  // Default limit of 50
    const offset = input?.offset ?? 0;  // Default offset of 0

    // Build and execute the query in one chain to avoid type issues
    const results = input?.file_type
      ? await db.select()
          .from(audioFilesTable)
          .where(eq(audioFilesTable.file_type, input.file_type))
          .orderBy(desc(audioFilesTable.created_at))
          .limit(limit)
          .offset(offset)
          .execute()
      : await db.select()
          .from(audioFilesTable)
          .orderBy(desc(audioFilesTable.created_at))
          .limit(limit)
          .offset(offset)
          .execute();

    // Convert numeric fields to proper types for the AudioFile schema
    return results.map(audioFile => ({
      ...audioFile,
      duration: audioFile.duration !== null ? audioFile.duration : null, // real type is already number or null
    }));
  } catch (error) {
    console.error('Failed to fetch audio files:', error);
    throw error;
  }
};