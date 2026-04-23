import React from 'react';
import { Activity } from 'lucide-react';
import RuggedLayout from '../../components/RuggedLayout';

interface AdminSectionPlaceholderProps {
  section: string;
}

const AdminSectionPlaceholder: React.FC<AdminSectionPlaceholderProps> = ({ section }) => {
  return (
    <RuggedLayout title={section}>
      <div className="h-full flex items-center justify-center">
        <div className="rugged-card max-w-xl text-center">
          <Activity size={40} className="mx-auto text-neon-cyan mb-4" />
          <h2 className="text-lg font-bold uppercase tracking-wider mb-2">Module Shift In Progress</h2>
          <p className="text-defence-400 text-sm leading-relaxed">
            This section has been routed according to the SENTINEL-X v2 architecture and is ready for the next phase implementation.
          </p>
        </div>
      </div>
    </RuggedLayout>
  );
};

export default AdminSectionPlaceholder;
