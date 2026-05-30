import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 10000
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  login: (username: string, password: string) =>
    api.post('/auth/login', { username, password }),
  logout: () => api.post('/auth/logout'),
  getProfile: () => api.get('/auth/profile')
};

export const clusterApi = {
  getAll: () => api.get('/clusters'),
  getById: (id: string) => api.get(`/clusters/${id}`),
  create: (data: any) => api.post('/clusters', data),
  update: (id: string, data: any) => api.put(`/clusters/${id}`, data),
  delete: (id: string) => api.delete(`/clusters/${id}`),
  getHealth: (id: string) => api.get(`/clusters/${id}/health`),
  addNode: (id: string, data: any) => api.post(`/clusters/${id}/nodes`, data),
  removeNode: (id: string, nodeId: string) => api.delete(`/clusters/${id}/nodes/${nodeId}`)
};

export const configApi = {
  getAll: (params?: { clusterId?: string; type?: string }) =>
    api.get('/configs', { params }),
  getById: (id: string) => api.get(`/configs/${id}`),
  create: (data: any) => api.post('/configs', data),
  update: (id: string, data: any) => api.put(`/configs/${id}`, data),
  delete: (id: string) => api.delete(`/configs/${id}`),
  getVersions: (id: string) => api.get(`/configs/${id}/versions`),
  getVersion: (id: string, version: number) =>
    api.get(`/configs/${id}/versions/${version}`),
  rollback: (id: string, version: number, includeRelated?: boolean) =>
    api.post(`/configs/${id}/rollback`, { version, includeRelated }),
  compare: (id: string, v1: number, v2: number) =>
    api.get(`/configs/${id}/compare`, { params: { v1, v2 } }),
  deploy: (id: string, data: any) => api.post(`/configs/${id}/deploy`, data),
  getDeployRecords: (id: string) => api.get(`/configs/${id}/deploy-records`),
  getDeployStatus: (recordId: string) => api.get(`/configs/deploy/${recordId}/status`),
  retryDeploy: (recordId: string) => api.post(`/configs/deploy/${recordId}/retry`),
  getRelations: (id: string) => api.get(`/configs/${id}/relations`),
  addRelation: (id: string, data: any) => api.post(`/configs/${id}/relations`, data),
  removeRelation: (id: string, targetId: string) => api.delete(`/configs/${id}/relations/${targetId}`),
  syncClusters: (id: string, targetClusterIds: string[]) =>
    api.post(`/configs/${id}/sync-clusters`, { targetClusterIds })
};

export const templateApi = {
  getAll: (params?: { type?: string; keyword?: string }) =>
    api.get('/templates', { params }),
  getById: (id: string) => api.get(`/templates/${id}`),
  create: (data: any) => api.post('/templates', data),
  update: (id: string, data: any) => api.put(`/templates/${id}`, data),
  delete: (id: string) => api.delete(`/templates/${id}`),
  apply: (id: string, data: any) => api.post(`/templates/${id}/apply`, data)
};

export const complianceApi = {
  getRules: (params?: { type?: string }) =>
    api.get('/compliance/rules', { params }),
  getRule: (id: string) => api.get(`/compliance/rules/${id}`),
  createRule: (data: any) => api.post('/compliance/rules', data),
  updateRule: (id: string, data: any) => api.put(`/compliance/rules/${id}`, data),
  deleteRule: (id: string) => api.delete(`/compliance/rules/${id}`),
  validate: (type: string, content: any) =>
    api.post('/compliance/validate', { type, content }),
  compare: (oldContent: any, newContent: any) =>
    api.post('/compliance/compare', { oldContent, newContent }),
  getSummary: (oldContent: any, newContent: any) =>
    api.post('/compliance/summary', { oldContent, newContent })
};

export const logsApi = {
  getAll: (params?: any) => api.get('/logs', { params }),
  getById: (id: string) => api.get(`/logs/${id}`)
};

export const dashboardApi = {
  getStats: () => api.get('/dashboard')
};

export default api;
