import { Socket } from 'socket.io';
import { Storage, GetSignedUrlConfig } from '@google-cloud/storage';
import { GoogleAuth, GaxiosResponse } from 'google-auth-library';
import { ClientToServerEvents, ServerToClientEvents } from '../types';
import { 
  StudyQuerySchema, 
  MetadataParamsSchema, 
  UploadUrlParamsSchema, 
  ImportParamsSchema 
} from '../schemas';

interface DicomHandlerDeps {
  auth: GoogleAuth;
  storage: Storage;
  gcpConfig: any;
  logAction: (clinicianId: string, action: string, outcome: string, resourceId?: string, metadata?: any) => Promise<void>;
}

export const registerDicomHandlers = (
  socket: Socket<ClientToServerEvents, ServerToClientEvents>,
  deps: DicomHandlerDeps
) => {
  const { auth, storage, gcpConfig, logAction } = deps;

  socket.on('query-studies', async (data) => {
    const { projectId, location, datasetId, storeId } = gcpConfig;
    
    if (!projectId || !location || !datasetId || !storeId) {
      socket.emit('query-studies-error', { message: 'GCP Healthcare API not configured.' });
      return;
    }

    const validation = StudyQuerySchema.safeParse(data);
    if (!validation.success) {
      socket.emit('query-studies-error', { message: 'Invalid query parameters', error: validation.error.message });
      return;
    }

    try {
      const query = validation.data;
      const client = await auth.getClient();
      const baseUrl = `https://healthcare.googleapis.com/v1beta1/projects/${projectId}/locations/${location}/datasets/${datasetId}/dicomStores/${storeId}/dicomWeb/studies`;
      
      const params = new URLSearchParams();
      if (query.patientName) params.append('PatientName', query.patientName);
      if (query.studyDate) params.append('StudyDate', query.studyDate);
      params.append('f', 'json');

      const response: GaxiosResponse<any> = await client.request({ url: `${baseUrl}?${params.toString()}`, method: 'GET' });
      
      await logAction(socket.id, 'QUERY_STUDIES', 'SUCCESS', undefined, query);
      socket.emit('query-studies-result', response.data);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      await logAction(socket.id, 'QUERY_STUDIES', 'FAILURE', undefined, { error: errorMessage });
      socket.emit('query-studies-error', { message: 'Failed to query studies.', error: errorMessage });
    }
  });

  socket.on('retrieve-metadata', async (params) => {
    const { projectId, location, datasetId, storeId } = gcpConfig;

    const validation = MetadataParamsSchema.safeParse(params);
    if (!validation.success) {
      socket.emit('retrieve-metadata-error', { message: 'Invalid parameters', error: validation.error.message });
      return;
    }

    try {
      const { studyInstanceUid } = validation.data;
      const client = await auth.getClient();
      const wadoUrl = `https://healthcare.googleapis.com/v1beta1/projects/${projectId}/locations/${location}/datasets/${datasetId}/dicomStores/${storeId}/dicomWeb/studies/${studyInstanceUid}/metadata`;

      const response: GaxiosResponse<any> = await client.request({ url: wadoUrl, method: 'GET' });
      
      await logAction(socket.id, 'RETRIEVE_METADATA', 'SUCCESS', studyInstanceUid);
      socket.emit('retrieve-metadata-result', response.data);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      await logAction(socket.id, 'RETRIEVE_METADATA', 'FAILURE', params.studyInstanceUid, { error: errorMessage });
      socket.emit('retrieve-metadata-error', { message: 'Failed to retrieve metadata.', error: errorMessage });
    }
  });

  socket.on('get-upload-url', async (params) => {
    const { bucketName } = gcpConfig;
    const validation = UploadUrlParamsSchema.safeParse(params);
    if (!validation.success || !bucketName) {
      socket.emit('upload-url-error', { message: bucketName ? 'Invalid parameters' : 'GCS Bucket not configured.' });
      return;
    }

    try {
      const { fileName, contentType } = validation.data;
      const options: GetSignedUrlConfig = {
        version: 'v4',
        action: 'write',
        expires: Date.now() + 15 * 60 * 1000,
        contentType: contentType || 'application/dicom',
      };

      const [url] = await storage.bucket(bucketName).file(fileName).getSignedUrl(options);
      socket.emit('upload-url-result', { url, fileName });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      socket.emit('upload-url-error', { message: 'Failed to generate upload URL.', error: errorMessage });
    }
  });

  socket.on('trigger-dicom-import', async (params) => {
    const { projectId, location, datasetId, storeId, bucketName } = gcpConfig;
    const validation = ImportParamsSchema.safeParse(params);
    
    if (!validation.success || !bucketName || !projectId || !location || !datasetId || !storeId) {
      socket.emit('import-error', { message: 'GCP configuration incomplete or invalid parameters.' });
      return;
    }

    try {
      const { fileName } = validation.data;
      const client = await auth.getClient();
      const importUrl = `https://healthcare.googleapis.com/v1beta1/projects/${projectId}/locations/${location}/datasets/${datasetId}/dicomStores/${storeId}:import`;

      const response: GaxiosResponse<any> = await client.request({
        url: importUrl,
        method: 'POST',
        data: { gcsSource: { uri: `gs://${bucketName}/${fileName}` } },
      });

      socket.emit('import-triggered', response.data);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      socket.emit('import-error', { message: 'Failed to trigger DICOM import.', error: errorMessage });
    }
  });
};