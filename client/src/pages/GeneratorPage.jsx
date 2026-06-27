import { useEffect, useRef, useState } from 'react';
import DownloadButton from '../components/DownloadButton';
import GenerateButton from '../components/GenerateButton';
import Spinner from '../components/Spinner';
import {
  fetchBuildStatus,
  getDownloadUrl,
  startBuild,
} from '../services/api';

const POLL_INTERVAL_MS = 3000;

export default function GeneratorPage() {
  const [buildId, setBuildId] = useState(null);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [downloadUrl, setDownloadUrl] = useState('');
  const pollRef = useRef(null);

  useEffect(() => {
    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
      }
    };
  }, []);

  const stopPolling = () => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  const pollStatus = (id) => {
    stopPolling();
    pollRef.current = setInterval(async () => {
      try {
        const data = await fetchBuildStatus(id);
        setStatus(data.status);

        if (data.status === 'Success' && data.downloadUrl) {
          setDownloadUrl(getDownloadUrl(data.downloadUrl));
          stopPolling();
        }

        if (data.status === 'Failed') {
          setError(data.error || 'Gradle build failed');
          stopPolling();
        }
      } catch (pollError) {
        setError(pollError.response?.data?.error || pollError.message);
        setStatus('Failed');
        stopPolling();
      }
    }, POLL_INTERVAL_MS);
  };

  const handleGenerate = async () => {
    setError('');
    setDownloadUrl('');
    setBuildId(null);
    setStatus('Building');

    try {
      const data = await startBuild();
      setBuildId(data.buildId);
      setStatus(data.status || 'Queued');
      pollStatus(data.buildId);
    } catch (requestError) {
      setStatus('Failed');
      setError(
        requestError.response?.data?.error ||
          requestError.message ||
          'Failed to start build.',
      );
    }
  };

  const isBuilding =
    status === 'Queued' || status === 'Building' || status === 'building';

  return (
    <main className="page">
      <div className="card">
        <div className="logo">RN</div>
        <h1 className="title">React Native APK Generator</h1>
        <p className="subtitle">
          Build a debug Android APK from the existing myapp React Native project.
        </p>

        <GenerateButton
          onClick={handleGenerate}
          disabled={isBuilding}
          loading={isBuilding}
        />

        {isBuilding ? (
          <div className="status-panel">
            <Spinner />
            <p className="status-text">
              {status === 'Queued' ? 'Queued...' : 'Building APK...'}
            </p>
            {buildId ? <p className="build-id">Build ID: {buildId}</p> : null}
            <p className="hint">Please wait. This may take several minutes.</p>
          </div>
        ) : null}

        {status === 'Success' && downloadUrl ? (
          <div className="status-panel success">
            <p className="status-text">APK ready for download.</p>
            <DownloadButton href={downloadUrl} />
          </div>
        ) : null}

        {error ? <div className="error-box">{error}</div> : null}
      </div>
    </main>
  );
}
