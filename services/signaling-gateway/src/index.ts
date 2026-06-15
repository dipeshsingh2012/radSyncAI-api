import express, { Request, Response } from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { Redis } from 'ioredis';
import cors from 'cors';
import dotenv from 'dotenv';
import { Storage, GetSignedUrlConfig } from '@google-cloud/storage';
import { GoogleAuth, type GaxiosResponse } from 'google-auth-library';
import { prisma } from './db/prisma'; // Assuming prisma.ts is in src/db/
import { registerSignalingHandlers } from './handlers/signaling'; // Corrected path
import { registerDicomHandlers } from './handlers/dicom'; // Corrected path
import { registerAiHandlers } from './handlers/ai';
import { 
  SignalPayload, 
  ServerToClientEvents, 
  ClientToServerEvents 
} from './types';
import { 
  ProxyParamsSchema 
} from './schemas';

dotenv.config();

// Environment Configuration
const PORT = process.env.PORT || 3000;
const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
const FRONTEND_URL = process.env.FRONTEND_URL || "*";
const AI_PROCESSOR_URL = process.env.AI_PROCESSOR_URL || 'http://localhost:8080';
const GCP_CONFIG = {
  projectId: process.env.GCP_PROJECT_ID,
  location: process.env.GCP_LOCATION,
  datasetId: process.env.DICOM_DATASET_ID,
  storeId: process.env.DICOM_STORE_ID,
  bucketName: process.env.GCS_BUCKET_NAME,
};

// Helper for HIPAA Audit Logging
const logAction = async (clinicianId: string, action: string, outcome: string, resourceId?: string, metadata?: any) => {
  try {
    await prisma.auditLog.create({
      data: {
        clinicianId, action, outcome, resourceId, resourceType: resourceId ? 'DICOM_STUDY' : null, metadata
      }
    });
  } catch (err) {
    console.error('Audit Log Failure:', err);
  }
};

// 4. GCP Healthcare API Proxy Logic setup
const isGcpConfigured = !!(GCP_CONFIG.projectId && GCP_CONFIG.location && GCP_CONFIG.datasetId && GCP_CONFIG.storeId);

if (!isGcpConfigured) {
  console.warn('⚠️ GCP Healthcare API environment variables are not fully configured. DICOM proxy will not function.');
}

const auth = new GoogleAuth({
  scopes: ['https://www.googleapis.com/auth/cloud-platform']
});

const app = express();
app.use(cors());

// 1. Health Check Endpoint for Cloud Run
app.get('/health', (req: Request, res: Response) => {
  res.status(200).json({ status: 'healthy', gcpProxy: isGcpConfigured });
});

// 1.5. WADO-RS Instance Proxy (Express) for binary pixel data
// Better than WebSockets for large binary transfers
app.get('/proxy/studies/:studyUid/series/:seriesUid/instances/:instanceUid', async (req: Request, res: Response) => {
  const { projectId, location, datasetId, storeId } = GCP_CONFIG;
  if (!isGcpConfigured) {
    res.status(500).json({ error: 'GCP Healthcare API not configured' });
    return;
  }

  try {
    const validation = ProxyParamsSchema.safeParse(req.params);
    if (!validation.success) {
      res.status(400).json({ error: 'Invalid parameters', details: validation.error.format() });
      return;
    }

    const client = await auth.getClient();
    const { studyUid, seriesUid, instanceUid } = validation.data;
    const url = `https://healthcare.googleapis.com/v1beta1/projects/${projectId}/locations/${location}/datasets/${datasetId}/dicomStores/${storeId}/dicomWeb/studies/${studyUid}/series/${seriesUid}/instances/${instanceUid}`;
    
    const response = await client.request({
      url,
      method: 'GET',
      responseType: 'stream'
    });

    response.data.pipe(res);
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve DICOM instance' });
  }
});

const httpServer = createServer(app);
const pubClient = new Redis(REDIS_URL);
const subClient = pubClient.duplicate(); // Use .duplicate() for a separate connection

const storage = new Storage();

// Add robust error handling for Redis clients
pubClient.on('error', (err) => console.error('Redis Pub Client Error:', err));
subClient.on('error', (err) => console.error('Redis Sub Client Error:', err));

// 2. Initialize Socket.io with Redis Adapter
const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: {
    origin: FRONTEND_URL,
    methods: ["GET", "POST"]
  }
});
io.adapter(createAdapter(pubClient, subClient));

// 2.5. Socket.io Authentication Middleware
io.use((socket, next) => {
  const token = socket.handshake.auth.token;

  if (process.env.NODE_ENV === 'production') {
    if (!token) {
      return next(new Error('Authentication error: Missing token'));
    }
    
    // Example verification logic for Google Cloud IAP or Identity Platform
    auth.verifyIdToken({
      idToken: token,
      audience: process.env.GCP_CLIENT_ID
    }).then(ticket => {
      (socket as any).user = ticket.getPayload();
      next();
    }).catch(err => {
      next(new Error('Authentication error: Invalid token'));
    });
  }
  next();
});

// 3. Signaling Logic
io.on('connection', (socket) => {
  console.log(`Clinician connected: ${socket.id}`);
  
  // Register modular handlers
  registerSignalingHandlers(io, socket);
  registerDicomHandlers(socket, { auth, storage, gcpConfig: GCP_CONFIG, logAction });
  registerAiHandlers(socket, { aiProcessorUrl: AI_PROCESSOR_URL, logAction });

  socket.on('disconnect', () => {
    console.log(`Clinician disconnected: ${socket.id}`);
  });
});

// 5. Graceful Shutdown Logic
const gracefulShutdown = async (signal: string) => {
  console.log(`\n${signal} received. Starting graceful shutdown...`);
  
  io.close(() => {
    console.log('Socket.io server closed.');
    httpServer.close(async () => {
      console.log('HTTP server closed.');
      await pubClient.quit();
      await subClient.quit();
      console.log('Redis connections closed.');
      process.exit(0);
    });
  });
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

httpServer.listen(PORT, () => {
  console.log(`Signaling Gateway running on port ${PORT}`);
});
