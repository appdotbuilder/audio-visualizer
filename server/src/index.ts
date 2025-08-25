import { initTRPC } from '@trpc/server';
import { createHTTPServer } from '@trpc/server/adapters/standalone';
import 'dotenv/config';
import cors from 'cors';
import superjson from 'superjson';
import {
  uploadAudioInputSchema,
  getAudioFilesInputSchema,
  getAudioFileByIdInputSchema,
  updateAudioMetadataInputSchema,
  saveVisualSnapshotInputSchema,
  getVisualSnapshotsByAudioIdInputSchema,
  deleteAudioFileInputSchema,
  deleteVisualSnapshotInputSchema
} from './schema';
import { uploadAudio } from './handlers/upload_audio';
import { getAudioFiles } from './handlers/get_audio_files';
import { getAudioFileById } from './handlers/get_audio_file_by_id';
import { updateAudioMetadata } from './handlers/update_audio_metadata';
import { saveVisualSnapshot } from './handlers/save_visual_snapshot';
import { getVisualSnapshotsByAudioId } from './handlers/get_visual_snapshots_by_audio_id';
import { deleteAudioFile } from './handlers/delete_audio_file';
import { deleteVisualSnapshot } from './handlers/delete_visual_snapshot';

const t = initTRPC.create({
  transformer: superjson,
});

const publicProcedure = t.procedure;
const router = t.router;

const appRouter = router({
  healthcheck: publicProcedure.query(() => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }),
  
  // Audio file management routes
  uploadAudio: publicProcedure
    .input(uploadAudioInputSchema)
    .mutation(({ input }) => uploadAudio(input)),
    
  getAudioFiles: publicProcedure
    .input(getAudioFilesInputSchema.optional())
    .query(({ input }) => getAudioFiles(input)),
    
  getAudioFileById: publicProcedure
    .input(getAudioFileByIdInputSchema)
    .query(({ input }) => getAudioFileById(input)),
    
  updateAudioMetadata: publicProcedure
    .input(updateAudioMetadataInputSchema)
    .mutation(({ input }) => updateAudioMetadata(input)),
    
  deleteAudioFile: publicProcedure
    .input(deleteAudioFileInputSchema)
    .mutation(({ input }) => deleteAudioFile(input)),
  
  // Visual snapshot management routes
  saveVisualSnapshot: publicProcedure
    .input(saveVisualSnapshotInputSchema)
    .mutation(({ input }) => saveVisualSnapshot(input)),
    
  getVisualSnapshotsByAudioId: publicProcedure
    .input(getVisualSnapshotsByAudioIdInputSchema)
    .query(({ input }) => getVisualSnapshotsByAudioId(input)),
    
  deleteVisualSnapshot: publicProcedure
    .input(deleteVisualSnapshotInputSchema)
    .mutation(({ input }) => deleteVisualSnapshot(input))
});

export type AppRouter = typeof appRouter;

async function start() {
  const port = process.env['SERVER_PORT'] || 2022;
  const server = createHTTPServer({
    middleware: (req, res, next) => {
      cors()(req, res, next);
    },
    router: appRouter,
    createContext() {
      return {};
    },
  });
  server.listen(port);
  console.log(`TRPC server listening at port: ${port}`);
}

start();