import React, { useState } from 'react';
import { Shield, Lock, UserRound } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';

import { isPrivilegedRole, loginWithPin } from '../../services/auth';

interface LocationState {
  from?: string;
}

const AdminLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as LocationState) || {};

  const [officerId, setOfficerId] = useState('ADM-0001');
  const [pin, setPin] = useState('0001');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      const profile = await loginWithPin(officerId.trim(), pin.trim());
      if (!isPrivilegedRole(profile.role)) {
        setError('This account does not have admin dashboard access.');
        return;
      }

      navigate(state.from || '/admin/overview', { replace: true });
    } catch {
      setError('Invalid credentials or backend unavailable.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-screen w-screen bg-defence-950 relative overflow-hidden flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(34,211,238,0.12),transparent_35%),radial-gradient(circle_at_80%_80%,rgba(34,197,94,0.10),transparent_30%)]" />
      <div className="absolute inset-0 opacity-15 animate-scanline">
        <div className="h-1 w-full bg-neon-cyan/30" />
      </div>

      <form onSubmit={handleSubmit} className="rugged-card w-full max-w-md z-10 bg-defence-900/80">
        <div className="flex items-center justify-center gap-3 mb-6">
          <Shield className="text-neon-green" size={26} />
          <h1 className="text-lg font-bold tracking-widest uppercase">SENTINEL-X Admin Login</h1>
        </div>

        <div className="space-y-4">
          <label className="block">
            <span className="text-[10px] uppercase tracking-widest text-defence-500">Officer ID</span>
            <div className="mt-1 relative">
              <UserRound className="absolute left-3 top-1/2 -translate-y-1/2 text-defence-500" size={14} />
              <input
                className="w-full bg-black border border-defence-800 pl-9 pr-3 py-2 text-sm"
                value={officerId}
                onChange={(e) => setOfficerId(e.target.value)}
                placeholder="ADM-0001"
                required
                autoFocus
              />
            </div>
          </label>

          <label className="block">
            <span className="text-[10px] uppercase tracking-widest text-defence-500">PIN</span>
            <div className="mt-1 relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-defence-500" size={14} />
              <input
                className="w-full bg-black border border-defence-800 pl-9 pr-3 py-2 text-sm"
                type="password"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="••••"
                required
              />
            </div>
          </label>

          {error ? <p className="text-red-400 text-xs">{error}</p> : null}

          <button className="cyber-button w-full" type="submit" disabled={loading}>
            {loading ? 'Authenticating...' : 'Enter Command Dashboard'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AdminLoginPage;
