import { z } from 'zod';

// Audio file schema
export const audioFileSchema = z.object({
  id: z.number(),
  filename: z.string(),
  original_filename: z.string(),
  file_size: z.number(),
  duration: z.number().nullable(), // Duration in seconds, nullable if not processed yet
  file_type: z.enum(['mp3', 'wav']),
  file_path: z.string(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type AudioFile = z.infer<typeof audioFileSchema>;

// Visual snapshot schema
export const visualSnapshotSchema = z.object({
  id: z.number(),
  audio_file_id: z.number(),
  snapshot_filename: z.string(),
  snapshot_path: z.string(),
  visual_config: z.string(), // JSON string containing visual generation parameters
  created_at: z.coerce.date()
});

export type VisualSnapshot = z.infer<typeof visualSnapshotSchema>;

// Input schema for uploading audio files
export const uploadAudioInputSchema = z.object({
  filename: z.string(),
  original_filename: z.string(),
  file_size: z.number().positive(),
  file_type: z.enum(['mp3', 'wav']),
  file_path: z.string()
});

export type UploadAudioInput = z.infer<typeof uploadAudioInputSchema>;

// Input schema for updating audio file metadata
export const updateAudioMetadataInputSchema = z.object({
  id: z.number(),
  duration: z.number().positive().optional()
});

export type UpdateAudioMetadataInput = z.infer<typeof updateAudioMetadataInputSchema>;

// Input schema for saving visual snapshots
export const saveVisualSnapshotInputSchema = z.object({
  audio_file_id: z.number(),
  snapshot_filename: z.string(),
  snapshot_path: z.string(),
  visual_config: z.string() // JSON string with visual parameters
});

export type SaveVisualSnapshotInput = z.infer<typeof saveVisualSnapshotInputSchema>;

// Query schema for getting audio files with optional filtering
export const getAudioFilesInputSchema = z.object({
  file_type: z.enum(['mp3', 'wav']).optional(),
  limit: z.number().int().positive().max(100).optional(),
  offset: z.number().int().nonnegative().optional()
});

export type GetAudioFilesInput = z.infer<typeof getAudioFilesInputSchema>;

// Schema for getting audio file by ID
export const getAudioFileByIdInputSchema = z.object({
  id: z.number()
});

export type GetAudioFileByIdInput = z.infer<typeof getAudioFileByIdInputSchema>;

// Schema for getting visual snapshots by audio file ID
export const getVisualSnapshotsByAudioIdInputSchema = z.object({
  audio_file_id: z.number()
});

export type GetVisualSnapshotsByAudioIdInput = z.infer<typeof getVisualSnapshotsByAudioIdInputSchema>;

// Schema for deleting audio file
export const deleteAudioFileInputSchema = z.object({
  id: z.number()
});

export type DeleteAudioFileInput = z.infer<typeof deleteAudioFileInputSchema>;

// Schema for deleting visual snapshot
export const deleteVisualSnapshotInputSchema = z.object({
  id: z.number()
});

export type DeleteVisualSnapshotInput = z.infer<typeof deleteVisualSnapshotInputSchema>;