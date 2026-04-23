import React, { useState, useEffect } from 'react';
import { Shield, Users, Activity, AlertTriangle, Clock, MapPin, Search } from 'lucide-react';
import axios from 'axios';
import RuggedLayout from '../components/RuggedLayout';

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

const AdminDashboard: React.FC = () => {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchLogs = async () => {
    try {
      const response = await axios.get('http://localhost:8000/logs');
      setLogs(response.data.reverse()); // Newest first
    } catch (error) {
      console.error("Failed to fetch logs", error);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = async (log_id: number) => {
    const newLocation = prompt("Enter Corrected Location ID:", "CORRECTED_LOC_001");
    if (!newLocation) return;

    try {
      await axios.put(`http://localhost:8000/logs/${log_id}`, {
        checkpoint_id: newLocation
      });
      fetchLogs();
    } catch (error) {
      console.error("Failed to update log", error);
      alert("Supervisor Auth Required for Forensics Edit");
    }
  };

  useEffect(() => {
    fetchLogs();
    const interval = setInterval(fetchLogs, 5000); // Polling every 5s
    return () => clearInterval(interval);
  }, []);

  const stats = [
    { label: "Total Rounds", value: logs.length, icon: Shield, color: "text-neon-cyan" },
    { label: "Active Personnel", value: new Set(logs.map(l => l.officer_id)).size, icon: Users, color: "text-neon-green" },
    { label: "Alert Status", value: "NORMAL", icon: Activity, color: "text-defence-400" },
    { label: "System Uptime", value: "99.9%", icon: Clock, color: "text-neon-amber" }
  ];

  return (
    <RuggedLayout title="Command & Control Centre">
      <div className="flex flex-col gap-6 h-full">
        
        {/* Top Analytics Bar */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {stats.map((stat, i) => (
            <div key={i} className="rugged-card flex items-center gap-4 bg-defence-900/40">
              <div className={`p-3 rounded-lg bg-defence-800 ${stat.color}`}>
                <stat.icon size={24} />
              </div>
              <div>
                <p className="text-[10px] text-defence-500 uppercase tracking-tighter">{stat.label}</p>
                <p className="text-xl font-bold tracking-widest">{stat.value}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1 min-h-0">
          
          {/* Main Activity Feed (Table) */}
          <div className="lg:col-span-2 rugged-card flex flex-col min-h-0">
            <div className="flex items-center justify-between border-b border-defence-800 pb-4 mb-4">
              <div className="flex items-center gap-2">
                <AlertTriangle className="text-neon-amber" size={18} />
                <h3 className="font-bold uppercase tracking-widest text-sm">Live Operational Log</h3>
              </div>
              <div className="flex gap-2">
                 <div className="relative">
                    <Search className="absolute left-2 top-1/2 -translate-y-1/2 text-defence-600" size={14} />
                    <input 
                      type="text" 
                      placeholder="FILTER BY ID..." 
                      className="bg-black border border-defence-800 text-[10px] pl-8 pr-2 py-1 uppercase font-mono focus:border-neon-cyan outline-none rounded"
                    />
                 </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar pr-2">
              <table className="w-full text-left font-mono text-xs">
                <thead className="sticky top-0 bg-defence-900 text-defence-500 uppercase z-10">
                  <tr>
                    <th className="py-2 font-normal">Timestamp</th>
                    <th className="py-2 font-normal">Officer</th>
                    <th className="py-2 font-normal">Location</th>
                    <th className="py-2 font-normal">Audit Hash</th>
                    <th className="py-2 font-normal text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-defence-800/30">
                  {loading && logs.length === 0 ? (
                    <tr><td colSpan={5} className="py-10 text-center italic text-defence-600">Initializing secure link...</td></tr>
                  ) : logs.length === 0 ? (
                    <tr><td colSpan={5} className="py-10 text-center italic text-defence-600">No active patrols detected.</td></tr>
                  ) : logs.map((log, i) => (
                    <tr key={i} className="hover:bg-defence-800/20 group transition-colors">
                      <td className="py-3 text-defence-400">
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </td>
                      <td className="py-3 font-bold text-defence-100">{log.officer_id}</td>
                      <td className="py-3">
                        <span className="flex items-center gap-1 text-neon-cyan">
                          <MapPin size={12} /> {log.checkpoint_id}
                        </span>
                      </td>
                      <td className="py-3 text-[10px] text-defence-600 truncate max-w-[100px]">{log.evidence_hash}</td>
                      <td className="py-3 text-right">
                        <div className="flex flex-col items-end gap-1">
                          <span className={`px-2 py-0.5 rounded-sm text-[9px] font-bold uppercase border ${
                            log.is_edited 
                              ? 'bg-neon-amber/10 text-neon-amber border-neon-amber/30' 
                              : 'bg-neon-green/10 text-neon-green border-neon-green/30'
                          }`}>
                            {log.is_edited ? 'Modified' : 'Verified'}
                          </span>
                          <button 
                            onClick={() => handleEdit(log.id)}
                            className="text-[9px] text-defence-600 hover:text-neon-cyan underline uppercase tracking-tighter"
                          >
                            Edit Entry
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Compartment Status Sidebar */}
          <div className="flex flex-col gap-6">
            <div className="rugged-card flex-1">
              <h3 className="text-xs font-bold text-defence-500 uppercase mb-4 border-b border-defence-800 pb-2 flex items-center justify-between">
                Vessel Integrity
                <Activity size={12} className="text-neon-green" />
              </h3>
              <div className="space-y-4">
                {[
                  { name: "Engine Room A1", status: "SECURE", time: "12m ago", level: 100 },
                  { name: "Aft Deck SEC", status: "SECURE", time: "28m ago", level: 100 },
                  { name: "Bridge Control", status: "PENDING", time: "85m ago", level: 40 },
                  { name: "Ammo Store 02", status: "SECURE", time: "2m ago", level: 100 },
                  { name: "Galleys B", status: "OVERDUE", time: "4h ago", level: 10 },
                ].map((comp, i) => (
                  <div key={i} className="bg-defence-950/50 p-3 border border-defence-800/50 group hover:border-defence-700 transition-all">
                    <div className="flex justify-between items-start mb-2">
                      <span className="text-xs font-bold text-defence-200">{comp.name}</span>
                      <span className={`text-[9px] font-bold px-1 rounded ${
                        comp.status === 'SECURE' ? 'text-neon-green bg-neon-green/10' : 
                        comp.status === 'PENDING' ? 'text-neon-amber bg-neon-amber/10' : 'text-red-500 bg-red-500/10'
                      }`}>
                        {comp.status}
                      </span>
                    </div>
                    <div className="w-full bg-defence-800 h-1 mt-1 overflow-hidden">
                      <div 
                        className={`h-full transition-all duration-1000 ${
                          comp.level > 80 ? 'bg-neon-green' : comp.level > 30 ? 'bg-neon-amber' : 'bg-red-500 animate-pulse'
                        }`}
                        style={{ width: `${comp.level}%` }}
                      ></div>
                    </div>
                    <div className="flex justify-between mt-2 text-[9px] text-defence-600 px-1">
                        <span>COMPLIANCE LEVEL: {comp.level}%</span>
                        <span>{comp.time}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rugged-card bg-defence-900 border-defence-700">
               <div className="text-center p-4">
                  <Shield size={48} className="text-defence-700 mx-auto mb-2 opacity-50" />
                  <p className="text-[10px] text-defence-500 uppercase leading-relaxed font-mono">
                    SENTINEL-X SECURITY PROTOCOL: <br/> 
                    ALL PATROL DATA IS ENCRYPTED & SIGNED VIA HARDWARE ATOM.
                  </p>
               </div>
            </div>
          </div>

        </div>
      </div>
    </RuggedLayout>
  );
};

export default AdminDashboard;
