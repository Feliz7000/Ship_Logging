import React, { useEffect, useState } from 'react';
import { Nfc, Plus, RefreshCcw } from 'lucide-react';

import RuggedLayout from '../../components/RuggedLayout';
import api from '../../services/api';

interface NfcTag {
  id: string;
  uid: string;
  compartment_id: string;
  tag_type: string;
  is_active: boolean;
}

interface Compartment {
  id: string;
  name: string;
  zone_code: string;
}

const NfcRegistryPage: React.FC = () => {
  const [tags, setTags] = useState<NfcTag[]>([]);
  const [compartments, setCompartments] = useState<Compartment[]>([]);
  const [form, setForm] = useState({ uid: '', compartment_id: '', tag_type: 'NTAG213' });

  const fetchData = async () => {
    try {
      const [tagsResponse, compartmentResponse] = await Promise.all([
        api.get('/nfc-tags'),
        api.get('/compartments'),
      ]);
      setTags(tagsResponse.data || []);
      setCompartments(compartmentResponse.data || []);
      if (!form.compartment_id && compartmentResponse.data?.length > 0) {
        setForm((prev) => ({ ...prev, compartment_id: compartmentResponse.data[0].id }));
      }
    } catch (error) {
      console.error('Failed to load NFC registry', error);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleRegister = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await api.post('/nfc-tags/register', form);
      setForm((prev) => ({ ...prev, uid: '' }));
      await fetchData();
    } catch (error) {
      console.error('Failed to register tag', error);
      alert('Failed to register NFC tag. Check UID and compartment mapping.');
    }
  };

  const handleDeactivate = async (id: string) => {
    try {
      await api.delete(`/nfc-tags/${id}`);
      await fetchData();
    } catch (error) {
      console.error('Failed to deactivate tag', error);
      alert('Failed to deactivate tag');
    }
  };

  return (
    <RuggedLayout title="NFC Tag Registry">
      <div className="flex flex-col gap-6 h-full">
        <form className="rugged-card grid grid-cols-1 md:grid-cols-5 gap-3" onSubmit={handleRegister}>
          <div className="md:col-span-5 flex items-center gap-2 border-b border-defence-800 pb-2">
            <Plus size={16} className="text-neon-cyan" />
            <h3 className="text-xs uppercase tracking-widest text-defence-400">Register NFC Tag</h3>
          </div>

          <input
            className="bg-black border border-defence-800 p-2 text-xs"
            placeholder="Tag UID"
            value={form.uid}
            onChange={(e) => setForm((prev) => ({ ...prev, uid: e.target.value }))}
            required
          />

          <select
            className="bg-black border border-defence-800 p-2 text-xs"
            value={form.compartment_id}
            onChange={(e) => setForm((prev) => ({ ...prev, compartment_id: e.target.value }))}
            required
          >
            {compartments.map((comp) => (
              <option key={comp.id} value={comp.id}>{comp.name} ({comp.zone_code})</option>
            ))}
          </select>

          <select
            className="bg-black border border-defence-800 p-2 text-xs"
            value={form.tag_type}
            onChange={(e) => setForm((prev) => ({ ...prev, tag_type: e.target.value }))}
          >
            <option value="NTAG213">NTAG213</option>
            <option value="NTAG215">NTAG215</option>
            <option value="MIFARE">MIFARE</option>
          </select>

          <button className="cyber-button md:col-span-2" type="submit">Register Tag</button>
        </form>

        <div className="rugged-card flex-1 min-h-0">
          <div className="flex items-center justify-between border-b border-defence-800 pb-2 mb-3">
            <div className="flex items-center gap-2">
              <Nfc size={16} className="text-neon-green" />
              <h3 className="text-xs uppercase tracking-widest text-defence-400">Registered Tags</h3>
            </div>
            <button className="text-defence-400 hover:text-neon-cyan" onClick={fetchData}>
              <RefreshCcw size={16} />
            </button>
          </div>

          <div className="overflow-auto max-h-[440px]">
            <table className="w-full text-xs font-mono">
              <thead className="text-defence-500 uppercase">
                <tr>
                  <th className="text-left py-2">UID</th>
                  <th className="text-left py-2">Compartment ID</th>
                  <th className="text-left py-2">Type</th>
                  <th className="text-left py-2">Status</th>
                  <th className="text-right py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-defence-800/40">
                {tags.length === 0 ? (
                  <tr><td colSpan={5} className="py-6 text-center text-defence-600">No tags registered.</td></tr>
                ) : (
                  tags.map((tag) => (
                    <tr key={tag.id}>
                      <td className="py-2 text-neon-cyan">{tag.uid}</td>
                      <td className="py-2">{tag.compartment_id}</td>
                      <td className="py-2">{tag.tag_type}</td>
                      <td className="py-2">{tag.is_active ? 'Active' : 'Inactive'}</td>
                      <td className="py-2 text-right">
                        <button
                          className="text-[10px] uppercase text-red-400 hover:text-red-300"
                          onClick={() => handleDeactivate(tag.id)}
                          disabled={!tag.is_active}
                        >
                          Deactivate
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

export default NfcRegistryPage;
