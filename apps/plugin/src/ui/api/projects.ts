// projects.ts – project API wrappers inside apps/plugin/src/ui/api (A-01).

import type { ProjectCreate, ProjectSummary, ProjectUpdate } from '@ddl/shared';
import { apiDelete, apiGet, apiPatch, apiPost, type ApiResult } from './client.js';

export function listProjects(token: string): Promise<ApiResult<{ items: ProjectSummary[] }>> {
  return apiGet<{ items: ProjectSummary[] }>('/api/v1/projects', token);
}

export function getProject(projectId: string, token: string): Promise<ApiResult<ProjectSummary>> {
  return apiGet<ProjectSummary>(`/api/v1/projects/${projectId}`, token);
}

export function createProject(
  input: ProjectCreate,
  token: string,
): Promise<ApiResult<ProjectSummary>> {
  return apiPost<ProjectSummary>('/api/v1/projects', input, token);
}

export function updateProject(
  projectId: string,
  input: ProjectUpdate,
  token: string,
): Promise<ApiResult<ProjectSummary>> {
  return apiPatch<ProjectSummary>(`/api/v1/projects/${projectId}`, input, token);
}

export function deleteProject(projectId: string, token: string): Promise<ApiResult<void>> {
  return apiDelete<void>(`/api/v1/projects/${projectId}`, token);
}
