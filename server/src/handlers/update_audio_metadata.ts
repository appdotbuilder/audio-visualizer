import { db } from '../db';
import { audioFilesTable } from '../db/schema';
import { type UpdateAudioMetadataInput, type AudioFile } from '../schema';
import { eq } from 'drizzle-orm';

export const updateAudioMetadata = async (input: UpdateAudioMetadataInput): Promise<AudioFile | null> => {
  try {
    // Build update values object with only provided fields
    const updateValues: { duration?: number; updated_at: Date } = {
      updated_at: new Date()
    };

    if (input.duration !== undefined) {
      updateValues.duration = input.duration; // Real column accepts number directly
    }

    // Update the audio file metadata
    const result = await db.update(audioFilesTable)
      .set(updateValues)
      .where(eq(audioFilesTable.id, input.id))
      .returning()
      .execute();

    // Return null if no record was found/updated
    if (result.length === 0) {
      return null;
    }

    // Return the updated audio file (real columns are already numbers)
    const audioFile = result[0];
    return audioFile;
  } catch (error) {
    console.error('Audio metadata update failed:', error);
    throw error;
  }
};