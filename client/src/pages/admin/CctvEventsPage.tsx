import React, { useEffect, useState } from 'react';
import { Camera, Plus, RefreshCcw } from 'lucide-react';

import RuggedLayout from '../../components/RuggedLayout';
import api from '../../services/api';
import { getAccessToken } from '../../services/auth';

interface CameraItem {
  id: string;
  name: string;
  rtsp_url: string;
  location_description?: string;
  covered_compartments?: string[];
  is_active: boolean;
}

interface TrackingEvent {
  id: string;
  camera_id: string;
  track_id: number;
  officer_id?: string;
  event_type: string;
  compartment_id?: string;
  detected_at: string;
  confidence_score?: string;
}

interface LiveStatus {
  status: string;
  active_cameras: number;
  live_connections: number;
  recent_event?: TrackingEvent | null;
  websocket_url: string;
}

const CctvEventsPage: React.FC = () => {
  const [cameras, setCameras] = useState<CameraItem[]>([]);
  const [events, setEvents] = useState<TrackingEvent[]>([]);
  const [liveSummary, setLiveSummary] = useState<LiveStatus | null>(null);
  const [liveStatus, setLiveStatus] = useState<'connected' | 'disconnected' | 'error'>('disconnected');
  const [cameraForm, setCameraForm] = useState({
    name: '',
    rtsp_url: '',
    location_description: '',
    covered_compartments: '',
  });

  const fetchData = async () => {
    try {
      const [cameraRes, eventRes] = await Promise.all([
        api.get('/cameras'),
        api.get('/tracking/events'),
      ]);
      setCameras(cameraRes.data || []);
      setEvents(eventRes.data || []);

      const liveRes = await api.get('/tracking/live');
      setLiveSummary(liveRes.data || null);
    } catch (error) {
      console.error('Failed to load CCTV data', error);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    const token = getAccessToken();
    if (!token) {
      setLiveStatus('disconnected');
      return;
    }

    const apiBase = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
    const wsBase = apiBase.startsWith('https://')
      ? apiBase.replace('https://', 'wss://')
      : apiBase.replace('http://', 'ws://');
    const wsUrl = `${wsBase}/tracking/live/ws?token=${encodeURIComponent(token)}`;

    const socket = new WebSocket(wsUrl);

    socket.onopen = () => {
      setLiveStatus('connected');
    };

    socket.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data) as TrackingEvent;
        setEvents((prev) => [payload, ...prev].slice(0, 200));
      } catch (error) {
        console.error('Failed to parse live tracking message', error);
      }
    };

    socket.onerror = () => {
      setLiveStatus('error');
    };

    socket.onclose = () => {
      setLiveStatus('disconnected');
    };

    const keepalive = window.setInterval(() => {
      if (socket.readyState === WebSocket.OPEN) {
        socket.send('ping');
      }
    }, 15000);

    return () => {
      window.clearInterval(keepalive);
      socket.close();
    };
  }, []);

  const handleCreateCamera = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      const coveredCompartments = cameraForm.covered_compartments
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean);

      await api.post('/cameras', {
        name: cameraForm.name,
        rtsp_url: cameraForm.rtsp_url,
        location_description: cameraForm.location_description || null,
        covered_compartments: coveredCompartments.length > 0 ? coveredCompartments : null,
      });

      setCameraForm({
        name: '',
        rtsp_url: '',
        location_description: '',
        covered_compartments: '',
      });

      await fetchData();
    } catch (error) {
      console.error('Failed to create camera', error);
      alert('Failed to register camera');
    }
  };

  return (
    <RuggedLayout title="CCTV Operations">
      <div className="flex flex-col gap-6 h-full">
        <div className="rugged-card grid grid-cols-1 md:grid-cols-4 gap-4 text-xs font-mono">
          <div>
            <div className="text-defence-500 uppercase tracking-widest mb-1">Live Status</div>
            <div className="text-neon-cyan">{liveSummary?.status ?? 'loading'}</div>
          </div>
          <div>
            <div className="text-defence-500 uppercase tracking-widest mb-1">Active Cameras</div>
            <div>{liveSummary?.active_cameras ?? 0}</div>
          </div>
          <div>
            <div className="text-defence-500 uppercase tracking-widest mb-1">WebSocket Clients</div>
            <div>{liveSummary?.live_connections ?? 0}</div>
          </div>
          <div>
            <div className="text-defence-500 uppercase tracking-widest mb-1">Latest Event</div>
            <div>{liveSummary?.recent_event?.detected_at ? new Date(liveSummary.recent_event.detected_at).toLocaleString() : 'none'}</div>
          </div>
        </div>

        <form className="rugged-card grid grid-cols-1 md:grid-cols-5 gap-3" onSubmit={handleCreateCamera}>
          <div className="md:col-span-5 flex items-center gap-2 border-b border-defence-800 pb-2">
            <Plus size={16} className="text-neon-cyan" />
            <h3 className="text-xs uppercase tracking-widest text-defence-400">Register Camera</h3>
          </div>
          <input className="bg-black border border-defence-800 p-2 text-xs" placeholder="Camera Name" value={cameraForm.name} onChange={(e) => setCameraForm((prev) => ({ ...prev, name: e.target.value }))} required />
          <input className="bg-black border border-defence-800 p-2 text-xs" placeholder="RTSP URL" value={cameraForm.rtsp_url} onChange={(e) => setCameraForm((prev) => ({ ...prev, rtsp_url: e.target.value }))} required />
          <input className="bg-black border border-defence-800 p-2 text-xs" placeholder="Location Description" value={cameraForm.location_description} onChange={(e) => setCameraForm((prev) => ({ ...prev, location_description: e.target.value }))} />
          <input className="bg-black border border-defence-800 p-2 text-xs" placeholder="Covered Compartment IDs (comma-separated)" value={cameraForm.covered_compartments} onChange={(e) => setCameraForm((prev) => ({ ...prev, covered_compartments: e.target.value }))} />
          <button className="cyber-button" type="submit">Create</button>
        </form>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 flex-1 min-h-0">
          <div className="rugged-card min-h-0 flex flex-col">
            <div className="flex items-center justify-between border-b border-defence-800 pb-2 mb-3">
              <div className="flex items-center gap-2">
                <Camera size={16} className="text-neon-green" />
                <h3 className="text-xs uppercase tracking-widest text-defence-400">Registered Cameras</h3>
              </div>
              <button className="text-defence-400 hover:text-neon-cyan" onClick={fetchData}>
                <RefreshCcw size={16} />
              </button>
            </div>

            <div className="overflow-auto max-h-[390px]">
              <table className="w-full text-xs font-mono">
                <thead className="text-defence-500 uppercase">
                  <tr>
                    <th className="text-left py-2">Name</th>
                    <th className="text-left py-2">RTSP</th>
                    <th className="text-left py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-defence-800/40">
                  {cameras.length === 0 ? (
                    <tr><td colSpan={3} className="py-6 text-center text-defence-600">No cameras registered.</td></tr>
                  ) : (
                    cameras.map((camera) => (
                      <tr key={camera.id}>
                        <td className="py-2">{camera.name}</td>
                        <td className="py-2 text-neon-cyan truncate max-w-40">{camera.rtsp_url}</td>
                        <td className="py-2">{camera.is_active ? 'Active' : 'Inactive'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rugged-card min-h-0 flex flex-col">
            <div className="flex items-center justify-between border-b border-defence-800 pb-2 mb-3">
              <div className="flex items-center gap-3">
                <h3 className="text-xs uppercase tracking-widest text-defence-400">Recent Tracking Events</h3>
                <span className={`text-[10px] uppercase px-2 py-0.5 border ${
                  liveStatus === 'connected'
                    ? 'text-neon-green border-neon-green/40'
                    : liveStatus === 'error'
                      ? 'text-red-400 border-red-400/40'
                      : 'text-defence-400 border-defence-700'
                }`}>
                  Live: {liveStatus}
                </span>
              </div>
              <button className="text-defence-400 hover:text-neon-cyan" onClick={fetchData}>
                <RefreshCcw size={16} />
              </button>
            </div>

            <div className="overflow-auto max-h-[390px]">
              <table className="w-full text-xs font-mono">
                <thead className="text-defence-500 uppercase">
                  <tr>
                    <th className="text-left py-2">Time</th>
                    <th className="text-left py-2">Camera</th>
                    <th className="text-left py-2">Event</th>
                    <th className="text-left py-2">Compartment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-defence-800/40">
                  {events.length === 0 ? (
                    <tr><td colSpan={4} className="py-6 text-center text-defence-600">No tracking events recorded.</td></tr>
                  ) : (
                    events.map((eventItem) => (
                      <tr key={eventItem.id}>
                        <td className="py-2">{new Date(eventItem.detected_at).toLocaleString()}</td>
                        <td className="py-2">{eventItem.camera_id}</td>
                        <td className="py-2 uppercase text-neon-amber">{eventItem.event_type}</td>
                        <td className="py-2">{eventItem.compartment_id || '-'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </RuggedLayout>
  );
};

export default CctvEventsPage;
