import React, { useEffect, useState } from 'react';
import { Route, RefreshCcw, Plus } from 'lucide-react';

import RuggedLayout from '../../components/RuggedLayout';
import api from '../../services/api';

interface Assignment {
  id: string;
  officer_id: string;
  compartment_id: string;
  shift_date: string;
  shift_type: string;
  is_completed: boolean;
}

interface Officer {
  id: string;
  name: string;
  rank: string;
}

interface Compartment {
  id: string;
  name: string;
  zone_code: string;
}

const AssignmentsPage: React.FC = () => {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [officers, setOfficers] = useState<Officer[]>([]);
  const [compartments, setCompartments] = useState<Compartment[]>([]);

  const [form, setForm] = useState({
    officer_id: '',
    compartment_id: '',
    shift_date: new Date().toISOString().slice(0, 10),
    shift_type: 'morning',
  });

  const fetchData = async () => {
    try {
      const [assignmentRes, officerRes, compartmentRes] = await Promise.all([
        api.get('/assignments'),
        api.get('/officers'),
        api.get('/compartments'),
      ]);

      setAssignments(assignmentRes.data || []);
      setOfficers(officerRes.data || []);
      setCompartments(compartmentRes.data || []);

      if (!form.officer_id && officerRes.data?.length > 0) {
        setForm((prev) => ({ ...prev, officer_id: officerRes.data[0].id }));
      }
      if (!form.compartment_id && compartmentRes.data?.length > 0) {
        setForm((prev) => ({ ...prev, compartment_id: compartmentRes.data[0].id }));
      }
    } catch (error) {
      console.error('Failed to load assignment data', error);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await api.post('/assignments', form);
      await fetchData();
    } catch (error) {
      console.error('Failed to create assignment', error);
      alert('Failed to create assignment');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/assignments/${id}`);
      await fetchData();
    } catch (error) {
      console.error('Failed to delete assignment', error);
      alert('Failed to delete assignment');
    }
  };

  return (
    <RuggedLayout title="Patrol Assignments">
      <div className="flex flex-col gap-6 h-full">
        <form className="rugged-card grid grid-cols-1 md:grid-cols-5 gap-3" onSubmit={handleCreate}>
          <div className="md:col-span-5 flex items-center gap-2 border-b border-defence-800 pb-2">
            <Plus size={16} className="text-neon-cyan" />
            <h3 className="text-xs uppercase tracking-widest text-defence-400">Create Assignment</h3>
          </div>

          <select className="bg-black border border-defence-800 p-2 text-xs" value={form.officer_id} onChange={(e) => setForm((prev) => ({ ...prev, officer_id: e.target.value }))} required>
            {officers.map((officer) => (
              <option key={officer.id} value={officer.id}>{officer.rank} {officer.name} ({officer.id})</option>
            ))}
          </select>

          <select className="bg-black border border-defence-800 p-2 text-xs" value={form.compartment_id} onChange={(e) => setForm((prev) => ({ ...prev, compartment_id: e.target.value }))} required>
            {compartments.map((comp) => (
              <option key={comp.id} value={comp.id}>{comp.name} ({comp.zone_code})</option>
            ))}
          </select>

          <input className="bg-black border border-defence-800 p-2 text-xs" type="date" value={form.shift_date} onChange={(e) => setForm((prev) => ({ ...prev, shift_date: e.target.value }))} required />

          <select className="bg-black border border-defence-800 p-2 text-xs" value={form.shift_type} onChange={(e) => setForm((prev) => ({ ...prev, shift_type: e.target.value }))}>
            <option value="morning">Morning</option>
            <option value="afternoon">Afternoon</option>
            <option value="night">Night</option>
            <option value="continuous">Continuous</option>
          </select>

          <button className="cyber-button" type="submit">Assign</button>
        </form>

        <div className="rugged-card flex-1 min-h-0">
          <div className="flex items-center justify-between border-b border-defence-800 pb-2 mb-3">
            <div className="flex items-center gap-2">
              <Route size={16} className="text-neon-green" />
              <h3 className="text-xs uppercase tracking-widest text-defence-400">Shift Assignments</h3>
            </div>
            <button className="text-defence-400 hover:text-neon-cyan" onClick={fetchData}>
              <RefreshCcw size={16} />
            </button>
          </div>

          <div className="overflow-auto max-h-[430px]">
            <table className="w-full text-xs font-mono">
              <thead className="text-defence-500 uppercase">
                <tr>
                  <th className="text-left py-2">Officer</th>
                  <th className="text-left py-2">Compartment</th>
                  <th className="text-left py-2">Date</th>
                  <th className="text-left py-2">Shift</th>
                  <th className="text-left py-2">Completed</th>
                  <th className="text-right py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-defence-800/40">
                {assignments.length === 0 ? (
                  <tr><td colSpan={6} className="py-6 text-center text-defence-600">No assignments available.</td></tr>
                ) : (
                  assignments.map((assignment) => (
                    <tr key={assignment.id}>
                      <td className="py-2">{assignment.officer_id}</td>
                      <td className="py-2">{assignment.compartment_id}</td>
                      <td className="py-2">{assignment.shift_date}</td>
                      <td className="py-2 capitalize">{assignment.shift_type}</td>
                      <td className="py-2">{assignment.is_completed ? 'Yes' : 'No'}</td>
                      <td className="py-2 text-right">
                        <button className="text-[10px] uppercase text-red-400 hover:text-red-300" onClick={() => handleDelete(assignment.id)}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </RuggedLayout>
  );
};

export default AssignmentsPage;
