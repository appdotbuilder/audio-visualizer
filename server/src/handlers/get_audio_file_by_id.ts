import { db } from '../db';
import { audioFilesTable } from '../db/schema';
import { type GetAudioFileByIdInput, type AudioFile } from '../schema';
import { eq } from 'drizzle-orm';

export const getAudioFileById = async (input: GetAudioFileByIdInput): Promise<AudioFile | null> => {
  try {
    // Query for the specific audio file by ID
    const results = await db.select()
      .from(audioFilesTable)
      .where(eq(audioFilesTable.id, input.id))
      .execute();

    // Return null if no audio file found
    if (results.length === 0) {
      return null;
    }

    const audioFile = results[0];

    // Convert numeric fields back to numbers and return
    return {
      ...audioFile,
      duration: audioFile.duration !== null ? parseFloat(audioFile.duration.toString()) : null
    };
  } catch (error) {
    console.error('Failed to get audio file by ID:', error);
    throw error;
  }
};