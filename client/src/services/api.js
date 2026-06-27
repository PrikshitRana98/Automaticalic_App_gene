import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '',
  timeout: 30000,
});

export async function startBuild() {
  const { data } = await api.post('/build');
  return data;
}

export async function fetchBuildStatus(buildId) {
  const { data } = await api.get(`/status/${buildId}`);
  return data;
}

export function getDownloadUrl(downloadPath) {
  const base = import.meta.env.VITE_API_URL || '';
  return `${base}${downloadPath}`;
}
