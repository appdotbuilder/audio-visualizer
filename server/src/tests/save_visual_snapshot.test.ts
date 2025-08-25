import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { audioFilesTable, visualSnapshotsTable } from '../db/schema';
import { type SaveVisualSnapshotInput } from '../schema';
import { saveVisualSnapshot } from '../handlers/save_visual_snapshot';
import { eq } from 'drizzle-orm';

// Test data for audio file (prerequisite)
const testAudioFile = {
  filename: 'test_audio.mp3',
  original_filename: 'original_test_audio.mp3',
  file_size: 1024000,
  duration: 180.5,
  file_type: 'mp3' as const,
  file_path: '/uploads/audio/test_audio.mp3'
};

// Test input for visual snapshot
const testInput: SaveVisualSnapshotInput = {
  audio_file_id: 0, // Will be set after creating audio file
  snapshot_filename: 'test_snapshot.png',
  snapshot_path: '/uploads/snapshots/test_snapshot.png',
  visual_config: JSON.stringify({
    visualization_type: 'waveform',
    colors: ['#ff0000', '#00ff00', '#0000ff'],
    width: 1920,
    height: 1080,
    background_color: '#000000'
  })
};

describe('saveVisualSnapshot', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should save a visual snapshot', async () => {
    // Create prerequisite audio file first
    const audioFileResult = await db.insert(audioFilesTable)
      .values(testAudioFile)
      .returning()
      .execute();

    const audioFileId = audioFileResult[0].id;
    const input = { ...testInput, audio_file_id: audioFileId };

    const result = await saveVisualSnapshot(input);

    // Verify returned data
    expect(result.audio_file_id).toEqual(audioFileId);
    expect(result.snapshot_filename).toEqual('test_snapshot.png');
    expect(result.snapshot_path).toEqual('/uploads/snapshots/test_snapshot.png');
    expect(result.visual_config).toEqual(testInput.visual_config);
    expect(result.id).toBeDefined();
    expect(typeof result.id).toBe('number');
    expect(result.id).toBeGreaterThan(0);
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should save visual snapshot to database', async () => {
    // Create prerequisite audio file first
    const audioFileResult = await db.insert(audioFilesTable)
      .values(testAudioFile)
      .returning()
      .execute();

    const audioFileId = audioFileResult[0].id;
    const input = { ...testInput, audio_file_id: audioFileId };

    const result = await saveVisualSnapshot(input);

    // Query database to verify data was saved
    const snapshots = await db.select()
      .from(visualSnapshotsTable)
      .where(eq(visualSnapshotsTable.id, result.id))
      .execute();

    expect(snapshots).toHaveLength(1);
    expect(snapshots[0].audio_file_id).toEqual(audioFileId);
    expect(snapshots[0].snapshot_filename).toEqual('test_snapshot.png');
    expect(snapshots[0].snapshot_path).toEqual('/uploads/snapshots/test_snapshot.png');
    expect(snapshots[0].visual_config).toEqual(testInput.visual_config);
    expect(snapshots[0].created_at).toBeInstanceOf(Date);
  });

  it('should throw error when audio file does not exist', async () => {
    const input = { ...testInput, audio_file_id: 999 }; // Non-existent ID

    await expect(saveVisualSnapshot(input))
      .rejects
      .toThrow(/Audio file with ID 999 not found/i);
  });

  it('should handle complex visual config JSON', async () => {
    // Create prerequisite audio file first
    const audioFileResult = await db.insert(audioFilesTable)
      .values(testAudioFile)
      .returning()
      .execute();

    const audioFileId = audioFileResult[0].id;
    
    const complexConfig = JSON.stringify({
      visualization_type: 'spectrogram',
      frequency_range: { min: 20, max: 20000 },
      time_resolution: 0.01,
      frequency_resolution: 10,
      color_scheme: 'viridis',
      amplitude_scale: 'logarithmic',
      window_function: 'hann',
      overlap_ratio: 0.75,
      dimensions: { width: 3840, height: 2160 },
      metadata: {
        generated_by: 'audio-visualizer-v2',
        timestamp: '2024-01-15T10:30:00Z',
        version: '2.1.0'
      }
    });

    const input: SaveVisualSnapshotInput = {
      audio_file_id: audioFileId,
      snapshot_filename: 'complex_snapshot.png',
      snapshot_path: '/uploads/snapshots/complex_snapshot.png',
      visual_config: complexConfig
    };

    const result = await saveVisualSnapshot(input);

    expect(result.visual_config).toEqual(complexConfig);
    
    // Verify the JSON can be parsed back
    const parsedConfig = JSON.parse(result.visual_config);
    expect(parsedConfig.visualization_type).toEqual('spectrogram');
    expect(parsedConfig.frequency_range.min).toEqual(20);
    expect(parsedConfig.dimensions.width).toEqual(3840);
    expect(parsedConfig.metadata.version).toEqual('2.1.0');
  });

  it('should save multiple snapshots for same audio file', async () => {
    // Create prerequisite audio file first
    const audioFileResult = await db.insert(audioFilesTable)
      .values(testAudioFile)
      .returning()
      .execute();

    const audioFileId = audioFileResult[0].id;

    // Create first snapshot
    const input1: SaveVisualSnapshotInput = {
      audio_file_id: audioFileId,
      snapshot_filename: 'waveform_snapshot.png',
      snapshot_path: '/uploads/snapshots/waveform_snapshot.png',
      visual_config: JSON.stringify({ type: 'waveform' })
    };

    // Create second snapshot
    const input2: SaveVisualSnapshotInput = {
      audio_file_id: audioFileId,
      snapshot_filename: 'spectrogram_snapshot.png',
      snapshot_path: '/uploads/snapshots/spectrogram_snapshot.png',
      visual_config: JSON.stringify({ type: 'spectrogram' })
    };

    const result1 = await saveVisualSnapshot(input1);
    const result2 = await saveVisualSnapshot(input2);

    expect(result1.id).not.toEqual(result2.id);
    expect(result1.audio_file_id).toEqual(result2.audio_file_id);

    // Verify both snapshots exist in database
    const snapshots = await db.select()
      .from(visualSnapshotsTable)
      .where(eq(visualSnapshotsTable.audio_file_id, audioFileId))
      .execute();

    expect(snapshots).toHaveLength(2);
    
    const filenames = snapshots.map(s => s.snapshot_filename).sort();
    expect(filenames).toEqual(['spectrogram_snapshot.png', 'waveform_snapshot.png']);
  });
});