import { z } from 'zod';

export const StudyQuerySchema = z.object({
  patientName: z.string().optional(),
  studyDate: z.string().optional(),
});

export const MetadataParamsSchema = z.object({
  studyInstanceUid: z.string().min(1),
});

export const UploadUrlParamsSchema = z.object({
  fileName: z.string().min(1),
  contentType: z.string().optional(),
});

export const ImportParamsSchema = z.object({
  fileName: z.string().min(1),
});

export const ProxyParamsSchema = z.object({
  studyUid: z.string().min(1),
  seriesUid: z.string().min(1),
  instanceUid: z.string().min(1),
});

export const AiAnalysisSchema = z.object({
  studyInstanceUid: z.string().min(1),
  seriesInstanceUid: z.string().optional(),
});