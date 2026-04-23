import React from 'react';
import { Shield, Bell, Wifi, Battery, LayoutDashboard, Route, Building2, Camera, Users, ScrollText, Fingerprint } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { getOfficerProfile, logoutSession } from '../services/auth';

interface RuggedLayoutProps {
  children: React.ReactNode;
  title: string;
}

const RuggedLayout: React.FC<RuggedLayoutProps> = ({ children, title }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const profile = getOfficerProfile();

  const handleLogout = async () => {
    await logoutSession();
    navigate('/admin/login', { replace: true });
  };

  const navItems = [
    { icon: LayoutDashboard, path: '/admin/overview', title: 'Command Hub' },
    { icon: Route, path: '/admin/patrol', title: 'Patrol Tracker' },
    { icon: Building2, path: '/admin/compartments', title: 'Compartments' },
    { icon: Camera, path: '/admin/cctv', title: 'CCTV' },
    { icon: Users, path: '/admin/officers', title: 'NFC Registry' },
    { icon: ScrollText, path: '/admin/logs', title: 'Logs' },
    { icon: Fingerprint, path: '/admin/audit', title: 'Audit' },
    { icon: Shield, path: '/inspect', title: 'Patrol SID' },
  ];

  return (
    <div className="flex h-screen bg-defence-950 overflow-hidden select-none">
      {/* Sidebar */}
      <aside className="w-16 flex flex-col items-center py-6 border-r border-defence-800 bg-defence-900/80">
        <div className="mb-10 text-neon-green">
          <Shield size={32} />
        </div>
        <nav className="flex flex-col gap-8 flex-1">
          {navItems.map((item) => (
            <button 
              key={item.path}
              onClick={() => navigate(item.path)}
              className={`transition-colors p-2 rounded ${
                (location.pathname === item.path || (item.path.startsWith('/admin') && location.pathname.startsWith(item.path))) 
                  ? 'text-neon-cyan bg-defence-800 shadow-[0_0_10px_rgba(34,211,238,0.2)]' 
                  : 'text-defence-400 hover:text-neon-cyan'
              }`}
              title={item.title}
            >
              <item.icon size={24} />
            </button>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-4 text-defence-600">
          <Wifi size={20} />
          <Battery size={20} />
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="h-16 border-b border-defence-800 flex items-center justify-between px-8 bg-defence-900/40">
          <div className="flex items-center gap-4">
            <div className="status-led status-led-active" />
            <h1 className="text-xl font-bold tracking-widest text-defence-100 uppercase">
              {title} <span className="text-defence-600 ml-2">v1.0.4-Beta</span>
            </h1>
          </div>
          <div className="flex items-center gap-6">
            <div className="flex flex-col items-end">
              <span className="text-xs text-defence-500 uppercase tracking-tighter">Current Vessel</span>
              <span className="text-sm font-bold text-neon-cyan">INS VIKRANT (R11)</span>
            </div>
            {profile ? (
              <div className="flex flex-col items-end">
                <span className="text-xs text-defence-500 uppercase tracking-tighter">Active Operator</span>
                <span className="text-xs font-bold text-defence-200">{profile.id} ({profile.role})</span>
              </div>
            ) : null}
            <button className="relative text-defence-400 hover:text-white">
              <Bell size={20} />
              <span className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full" />
            </button>
            <button onClick={handleLogout} className="text-[10px] uppercase tracking-widest border border-defence-700 px-3 py-1 text-defence-300 hover:text-neon-cyan hover:border-neon-cyan">
              Logout
            </button>
          </div>
        </header>

        {/* Content View */}
        <section className="flex-1 p-6 overflow-y-auto relative scroll-smooth bg-grid-pattern">
          {children}
          
          {/* Decorative Corner Elements */}
          <div className="absolute top-0 left-0 w-8 h-8 border-t-2 border-l-2 border-defence-600 opacity-20 pointer-events-none" />
          <div className="absolute top-0 right-0 w-8 h-8 border-t-2 border-r-2 border-defence-600 opacity-20 pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-8 h-8 border-b-2 border-l-2 border-defence-600 opacity-20 pointer-events-none" />
          <div className="absolute bottom-0 right-0 w-8 h-8 border-b-2 border-r-2 border-defence-600 opacity-20 pointer-events-none" />
        </section>

        {/* Footer/Status Bar */}
        <footer className="h-8 border-t border-defence-800 bg-defence-950 flex items-center justify-between px-4 text-[10px] text-defence-600 uppercase tracking-widest">
          <div className="flex gap-4">
            <span>Lat: 18.9220 N</span>
            <span>Lon: 72.8347 E</span>
          </div>
          <div className="flex gap-4 italic font-bold">
            <span className="text-neon-green">Security State: Alpha</span>
            <span>Local Time: {new Date().toLocaleTimeString()}</span>
          </div>
        </footer>
      </main>
    </div>
  );
};

export default RuggedLayout;
