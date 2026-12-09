// projects.ts – internal file-workspace API wrappers inside apps/plugin/src/ui/api (A-01).
// Maps the currently open Figma file 1-to-1 to a backend workspace container without user-facing project setup.

import type { ProjectSummary } from '@ddl/shared';
import { apiGet, apiPost, type ApiResult } from './client.js';

export function findFileWorkspace(
  fileKey: string,
  token: string,
): Promise<ApiResult<{ items: ProjectSummary[] }>> {
  return apiGet<{ items: ProjectSummary[] }>(
    `/api/v1/projects?fileKey=${encodeURIComponent(fileKey)}`,
    token,
  );
}

export function ensureFileWorkspace(
  options: { fileKey: string; fileName: string },
  token: string,
): Promise<ApiResult<ProjectSummary>> {
  const safeName = (options.fileName.trim() || 'Untitled Figma file').slice(0, 80);
  const safeFileName = (options.fileName.trim() || 'Untitled Figma file').slice(0, 200);
  return apiPost<ProjectSummary>(
    '/api/v1/projects',
    {
      name: safeName,
      type: 'OTHER',
      figmaFileKey: options.fileKey,
      figmaFileName: safeFileName,
    },
    token,
  );
}
