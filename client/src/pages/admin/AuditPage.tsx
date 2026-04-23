import React, { useEffect, useState } from 'react';
import { RefreshCcw, Search, Download } from 'lucide-react';

import RuggedLayout from '../../components/RuggedLayout';
import api from '../../services/api';

interface AuditLog {
  id: number;
  log_entry_id: number;
  changed_at: string;
  changed_by: string;
  previous_state: Record<string, string>;
}

const AuditPage: React.FC = () => {
  const [auditRows, setAuditRows] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [logEntryFilter, setLogEntryFilter] = useState('');
  const [changedByFilter, setChangedByFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [totalCount, setTotalCount] = useState(0);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const fetchAudit = async () => {
    setLoading(true);
    try {
      const response = await api.get('/audit', {
        params: {
          log_entry_id: logEntryFilter || undefined,
          changed_by: changedByFilter || undefined,
          limit: pageSize,
          offset: (page - 1) * pageSize,
        },
      });
      setAuditRows(response.data || []);
      const totalHeader = response.headers['x-total-count'];
      setTotalCount(totalHeader ? Number(totalHeader) : response.data?.length || 0);
    } catch (error) {
      console.error('Failed to fetch audit logs', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAudit();
  }, [page, pageSize]);

  const downloadCsv = async () => {
    try {
      const response = await api.get('/audit/export/csv', {
        params: {
          log_entry_id: logEntryFilter || undefined,
          changed_by: changedByFilter || undefined,
        },
        responseType: 'blob',
      });

      const blob = new Blob([response.data], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `audit_export_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to export audit CSV', error);
      alert('Failed to export CSV');
    }
  };

  return (
    <RuggedLayout title="Forensic Audit Trail">
      <div className="flex flex-col gap-6 h-full">
        <div className="rugged-card">
          <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
            <input
              className="bg-black border border-defence-800 p-2 text-xs"
              placeholder="Filter Log ID"
              value={logEntryFilter}
              onChange={(e) => setLogEntryFilter(e.target.value)}
            />
            <input
              className="bg-black border border-defence-800 p-2 text-xs"
              placeholder="Filter Changed By"
              value={changedByFilter}
              onChange={(e) => setChangedByFilter(e.target.value)}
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
            <button className="cyber-button" onClick={fetchAudit}>
              <Search size={14} className="inline mr-1" /> Search
            </button>
            <button className="border border-defence-700 text-defence-300 hover:text-neon-cyan px-3 py-2 text-xs uppercase" onClick={fetchAudit}>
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
                  <th className="text-left py-2">Changed At</th>
                  <th className="text-left py-2">Log ID</th>
                  <th className="text-left py-2">Changed By</th>
                  <th className="text-left py-2">Previous State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-defence-800/40">
                {loading ? (
                  <tr><td colSpan={4} className="py-8 text-center text-defence-600">Loading audit trail...</td></tr>
                ) : auditRows.length === 0 ? (
                  <tr><td colSpan={4} className="py-8 text-center text-defence-600">No audit records found.</td></tr>
                ) : auditRows.map((row) => (
                  <tr key={row.id} className="hover:bg-defence-800/20 align-top">
                    <td className="py-2">{new Date(row.changed_at).toLocaleString()}</td>
                    <td className="py-2">{row.log_entry_id}</td>
                    <td className="py-2 text-neon-amber">{row.changed_by}</td>
                    <td className="py-2">
                      <pre className="whitespace-pre-wrap text-[10px] leading-relaxed text-defence-300">
                        {JSON.stringify(row.previous_state, null, 2)}
                      </pre>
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

export default AuditPage;
