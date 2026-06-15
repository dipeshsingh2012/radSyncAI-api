import { Socket } from 'socket.io';
import { ClientToServerEvents, ServerToClientEvents } from '../types';
import { AiAnalysisSchema } from '../schemas';

interface AiHandlerDeps {
  aiProcessorUrl: string;
  logAction: (clinicianId: string, action: string, outcome: string, resourceId?: string, metadata?: any) => Promise<void>;
}

export const registerAiHandlers = (
  socket: Socket<ClientToServerEvents, ServerToClientEvents>,
  deps: AiHandlerDeps
) => {
  const { aiProcessorUrl, logAction } = deps;

  socket.on('request-ai-analysis', async (params) => {
    const validation = AiAnalysisSchema.safeParse(params);
    
    if (!validation.success) {
      return socket.emit('ai-analysis-completed', { 
        studyInstanceUid: params.studyInstanceUid || 'unknown', 
        results: { error: 'Invalid parameters', details: validation.error.format() } 
      });
    }

    const { studyInstanceUid, seriesInstanceUid } = validation.data;

    try {
      await logAction(socket.id, 'REQUEST_AI_ANALYSIS', 'PENDING', studyInstanceUid);
      
      // Notify the client that the analysis has started
      socket.emit('ai-analysis-started', { studyInstanceUid });

      // Forward request to the Python AI Processor with a timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 60000); // 1 minute timeout

      const response = await fetch(`${aiProcessorUrl}/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          study_instance_uid: studyInstanceUid,
          series_instance_uid: seriesInstanceUid
        }),
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);

      if (!response.ok) throw new Error('AI Processor returned an error');

      const results = await response.json();

      await logAction(socket.id, 'REQUEST_AI_ANALYSIS', 'SUCCESS', studyInstanceUid, results);
      
      // Emit results back to the client
      socket.emit('ai-analysis-completed', { studyInstanceUid, results });

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      await logAction(socket.id, 'REQUEST_AI_ANALYSIS', 'FAILURE', studyInstanceUid, { error: errorMessage });
      
      // Ensure the UI is notified of the failure to clear loading states
      socket.emit('ai-analysis-completed', { 
        studyInstanceUid, 
        results: { error: true, message: errorMessage } 
      });
    }
  });
};