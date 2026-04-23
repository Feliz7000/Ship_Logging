import React, { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';

import { ensureAdminSession } from '../../services/auth';

interface ProtectedAdminRouteProps {
  children: React.ReactElement;
}

const ProtectedAdminRoute: React.FC<ProtectedAdminRouteProps> = ({ children }) => {
  const location = useLocation();
  const [checking, setChecking] = useState(true);
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    let active = true;

    const runCheck = async () => {
      const valid = await ensureAdminSession();
      if (active) {
        setAuthorized(valid);
        setChecking(false);
      }
    };

    runCheck();

    return () => {
      active = false;
    };
  }, [location.pathname]);

  if (checking) {
    return (
      <div className="h-screen w-screen bg-defence-950 flex items-center justify-center">
        <div className="rugged-card text-center max-w-sm">
          <p className="text-xs uppercase tracking-widest text-defence-500 mb-2">Authenticating</p>
          <p className="text-sm text-defence-300">Validating secure access token...</p>
        </div>
      </div>
    );
  }

  if (!authorized) {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  }

  return children;
};

export default ProtectedAdminRoute;
