import React, { useEffect, useMemo, useState } from 'react';
import { RefreshCcw, Search, MapPin, PencilLine, Download } from 'lucide-react';

import RuggedLayout from '../../components/RuggedLayout';
import api from '../../services/api';

interface LogEntry {
  id: number;
  officer_id: string;
  checkpoint_id: string;
  timestamp: string;
  evidence_hash: string;
  device_id: string;
  is_edited: boolean;
  last_modified?: string;
}

const LogsPage: React.FC = () => {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [officerFilter, setOfficerFilter] = useState('');
  const [checkpointFilter, setCheckpointFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [totalCount, setTotalCount] = useState(0);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [newCheckpoint, setNewCheckpoint] = useState('');
  const [saving, setSaving] = useState(false);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const response = await api.get('/logs', {
        params: {
          officer_id: officerFilter || undefined,
          checkpoint_id: checkpointFilter || undefined,
          limit: pageSize,
          offset: (page - 1) * pageSize,
        },
      });
      setLogs(response.data || []);
      const totalHeader = response.headers['x-total-count'];
      setTotalCount(totalHeader ? Number(totalHeader) : response.data?.length || 0);
    } catch (error) {
      console.error('Failed to fetch logs', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [page, pageSize]);

  const downloadCsv = async () => {
    try {
      const response = await api.get('/logs/export/csv', {
        params: {
          officer_id: officerFilter || undefined,
          checkpoint_id: checkpointFilter || undefined,
        },
        responseType: 'blob',
      });

      const blob = new Blob([response.data], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `logs_export_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to export logs CSV', error);
      alert('Failed to export CSV');
    }
  };

  const beginEdit = (log: LogEntry) => {
    setEditingId(log.id);
    setNewCheckpoint(log.checkpoint_id);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setNewCheckpoint('');
  };

  const saveEdit = async () => {
    if (!editingId || !newCheckpoint.trim()) return;

    setSaving(true);
    try {
      await api.put(`/logs/${editingId}`, { checkpoint_id: newCheckpoint.trim() });
      await fetchLogs();
      cancelEdit();
    } catch (error) {
      console.error('Failed to update log', error);
      alert('Failed to update log');
    } finally {
      setSaving(false);
    }
  };

  const rows = useMemo(() => logs, [logs]);

  return (
    <RuggedLayout title="Log Explorer">
      <div className="flex flex-col gap-6 h-full">
        <div className="rugged-card">
          <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
            <input
              className="bg-black border border-defence-800 p-2 text-xs"
              placeholder="Filter Officer ID"
              value={officerFilter}
              onChange={(e) => setOfficerFilter(e.target.value)}
            />
            <input
              className="bg-black border border-defence-800 p-2 text-xs"
              placeholder="Filter Checkpoint"
              value={checkpointFilter}
              onChange={(e) => setCheckpointFilter(e.target.value)}
            />
            <select
              className="bg-black border border-defence-800 p-2 text-xs"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
            >
              <option value={10}>10 / page</option>
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
              <option value={100}>100 / page</option>
            </select>
            <button className="cyber-button" onClick={fetchLogs}>
              <Search size={14} className="inline mr-1" /> Search
            </button>
            <button className="border border-defence-700 text-defence-300 hover:text-neon-cyan px-3 py-2 text-xs uppercase" onClick={fetchLogs}>
              <RefreshCcw size={14} className="inline mr-1" /> Refresh
            </button>
            <button className="border border-defence-700 text-defence-300 hover:text-neon-green px-3 py-2 text-xs uppercase" onClick={downloadCsv}>
              <Download size={14} className="inline mr-1" /> Export CSV
            </button>
          </div>
        </div>

        <div className="rugged-card flex-1 min-h-0">
          <div className="flex items-center justify-between mb-3 text-xs text-defence-400">
            <span>Total Records: {totalCount}</span>
            <div className="space-x-2">
              <button
                className="border border-defence-700 px-2 py-1 uppercase disabled:opacity-40"
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                disabled={page <= 1}
              >
                Prev
              </button>
              <span>Page {page} / {totalPages}</span>
              <button
                className="border border-defence-700 px-2 py-1 uppercase disabled:opacity-40"
                onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                disabled={page >= totalPages}
              >
                Next
              </button>
            </div>
          </div>
          <div className="overflow-auto max-h-[560px]">
            <table className="w-full text-xs font-mono">
              <thead className="text-defence-500 uppercase sticky top-0 bg-defence-900 z-10">
                <tr>
                  <th className="text-left py-2">Time</th>
                  <th className="text-left py-2">Officer</th>
                  <th className="text-left py-2">Checkpoint</th>
                  <th className="text-left py-2">Device</th>
                  <th className="text-left py-2">Status</th>
                  <th className="text-right py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-defence-800/40">
                {loading ? (
                  <tr><td colSpan={6} className="py-8 text-center text-defence-600">Loading logs...</td></tr>
                ) : rows.length === 0 ? (
                  <tr><td colSpan={6} className="py-8 text-center text-defence-600">No logs found.</td></tr>
                ) : rows.map((log) => (
                  <tr key={log.id} className="hover:bg-defence-800/20">
                    <td className="py-2">{new Date(log.timestamp).toLocaleString()}</td>
                    <td className="py-2">{log.officer_id}</td>
                    <td className="py-2">
                      {editingId === log.id ? (
                        <input
                          className="bg-black border border-defence-800 p-1 text-xs"
                          value={newCheckpoint}
                          onChange={(e) => setNewCheckpoint(e.target.value)}
                        />
                      ) : (
                        <span className="text-neon-cyan inline-flex items-center gap-1">
                          <MapPin size={12} /> {log.checkpoint_id}
                        </span>
                      )}
                    </td>
                    <td className="py-2">{log.device_id}</td>
                    <td className="py-2">{log.is_edited ? 'Modified' : 'Verified'}</td>
                    <td className="py-2 text-right space-x-2">
                      {editingId === log.id ? (
                        <>
                          <button className="text-neon-green text-[10px] uppercase" onClick={saveEdit} disabled={saving}>
                            {saving ? 'Saving...' : 'Save'}
                          </button>
                          <button className="text-defence-300 text-[10px] uppercase" onClick={cancelEdit}>Cancel</button>
                        </>
                      ) : (
                        <button className="text-neon-amber text-[10px] uppercase" onClick={() => beginEdit(log)}>
                          <PencilLine size={12} className="inline mr-1" /> Edit
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </RuggedLayout>
  );
};

export default LogsPage;
