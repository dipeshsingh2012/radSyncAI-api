// Define types for Socket.io events to improve type safety
export interface SignalPayload {
  targetId: string;
  signalData: any;
}

export interface ServerToClientEvents {
  'peer-joined': (data: { peerId: string }) => void;
  'signal-relay': (data: { senderId: string; signalData: any }) => void;
  'query-studies-result': (data: any) => void;
  'query-studies-error': (error: { message: string; error?: string }) => void;
  'retrieve-metadata-result': (data: any) => void;
  'retrieve-metadata-error': (error: { message: string; error?: string }) => void;
  'upload-url-result': (data: { url: string; fileName: string }) => void;
  'upload-url-error': (error: { message: string; error?: string }) => void;
  'import-triggered': (data: any) => void;
  'import-error': (error: { message: string; error?: string }) => void;
  'ai-analysis-started': (data: { studyInstanceUid: string }) => void;
  'ai-analysis-completed': (data: { studyInstanceUid: string; results: any }) => void;
}

export interface ClientToServerEvents {
  'join-session': (sessionId: string) => void;
  'signal': (payload: SignalPayload) => void;
  'query-studies': (query: { patientName?: string; studyDate?: string }) => void;
  'retrieve-metadata': (params: { studyInstanceUid: string }) => void;
  'get-upload-url': (params: { fileName: string; contentType: string }) => void;
  'trigger-dicom-import': (params: { fileName: string }) => void;
  'request-ai-analysis': (params: { studyInstanceUid: string; seriesInstanceUid?: string }) => void;
}