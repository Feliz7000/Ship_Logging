import React, { useEffect, useState } from 'react';
import { Building2, Plus, ListChecks, RefreshCcw, Trash2 } from 'lucide-react';

import RuggedLayout from '../../components/RuggedLayout';
import api from '../../services/api';

interface Compartment {
  id: string;
  name: string;
  deck_level: string;
  zone_code: string;
  nfc_tag_uid?: string;
  required_patrol_interval_mins: number;
  is_active: boolean;
}

interface ChecklistItem {
  id: string;
  compartment_id: string;
  label: string;
  is_mandatory: boolean;
  requires_photo: boolean;
  sort_order: number;
  is_active: boolean;
}

const CompartmentsPage: React.FC = () => {
  const [compartments, setCompartments] = useState<Compartment[]>([]);
  const [selectedCompartment, setSelectedCompartment] = useState<string>('');
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [editingCompartmentId, setEditingCompartmentId] = useState<string | null>(null);
  const [editingChecklistId, setEditingChecklistId] = useState<string | null>(null);
  const [savingCompartmentId, setSavingCompartmentId] = useState<string | null>(null);
  const [savingChecklistId, setSavingChecklistId] = useState<string | null>(null);

  const [compartmentEditForm, setCompartmentEditForm] = useState({
    name: '',
    deck_level: '',
    zone_code: '',
    nfc_tag_uid: '',
    required_patrol_interval_mins: 60,
  });

  const [checklistEditForm, setChecklistEditForm] = useState({
    label: '',
    sort_order: 1,
    is_mandatory: true,
    requires_photo: false,
  });

  const [createForm, setCreateForm] = useState({
    name: '',
    deck_level: '',
    zone_code: '',
    nfc_tag_uid: '',
    required_patrol_interval_mins: 60,
  });

  const [checklistForm, setChecklistForm] = useState({
    label: '',
    is_mandatory: true,
    requires_photo: false,
    sort_order: 1,
  });

  const fetchCompartments = async () => {
    setLoading(true);
    try {
      const response = await api.get('/compartments');
      setCompartments(response.data || []);
      if (!selectedCompartment && response.data?.length > 0) {
        setSelectedCompartment(response.data[0].id);
      }
    } catch (error) {
      console.error('Failed to fetch compartments', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchChecklist = async (compartmentId: string) => {
    if (!compartmentId) {
      setChecklist([]);
      return;
    }

    try {
      const response = await api.get(`/compartments/${compartmentId}/checklist`);
      setChecklist(response.data || []);
    } catch (error) {
      console.error('Failed to fetch checklist', error);
    }
  };

  useEffect(() => {
    fetchCompartments();
  }, []);

  useEffect(() => {
    fetchChecklist(selectedCompartment);
  }, [selectedCompartment]);

  const handleCreateCompartment = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await api.post('/compartments', {
        ...createForm,
        nfc_tag_uid: createForm.nfc_tag_uid || null,
      });
      setCreateForm({
        name: '',
        deck_level: '',
        zone_code: '',
        nfc_tag_uid: '',
        required_patrol_interval_mins: 60,
      });
      await fetchCompartments();
    } catch (error) {
      console.error('Failed to create compartment', error);
      alert('Failed to create compartment');
    }
  };

  const handleDeactivateCompartment = async (id: string) => {
    try {
      await api.delete(`/compartments/${id}`);
      await fetchCompartments();
      if (selectedCompartment === id) {
        setSelectedCompartment('');
      }
    } catch (error) {
      console.error('Failed to deactivate compartment', error);
      alert('Failed to deactivate compartment');
    }
  };

  const beginCompartmentEdit = (comp: Compartment) => {
    setEditingCompartmentId(comp.id);
    setCompartmentEditForm({
      name: comp.name,
      deck_level: comp.deck_level,
      zone_code: comp.zone_code,
      nfc_tag_uid: comp.nfc_tag_uid || '',
      required_patrol_interval_mins: comp.required_patrol_interval_mins,
    });
  };

  const cancelCompartmentEdit = () => {
    setEditingCompartmentId(null);
  };

  const saveCompartmentEdit = async (id: string) => {
    try {
      setSavingCompartmentId(id);
      await api.put(`/compartments/${id}`, {
        ...compartmentEditForm,
        nfc_tag_uid: compartmentEditForm.nfc_tag_uid || null,
      });
      setEditingCompartmentId(null);
      await fetchCompartments();
    } catch (error) {
      console.error('Failed to update compartment', error);
      alert('Failed to update compartment');
    } finally {
      setSavingCompartmentId(null);
    }
  };

  const handleAddChecklistItem = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedCompartment) return;

    try {
      await api.post(`/compartments/${selectedCompartment}/checklist`, checklistForm);
      setChecklistForm({
        label: '',
        is_mandatory: true,
        requires_photo: false,
        sort_order: 1,
      });
      await fetchChecklist(selectedCompartment);
    } catch (error) {
      console.error('Failed to add checklist item', error);
      alert('Failed to add checklist item');
    }
  };

  const handleDeleteChecklistItem = async (itemId: string) => {
    try {
      await api.delete(`/compartments/checklist-items/${itemId}`);
      await fetchChecklist(selectedCompartment);
    } catch (error) {
      console.error('Failed to remove checklist item', error);
      alert('Failed to remove checklist item');
    }
  };

  const beginChecklistEdit = (item: ChecklistItem) => {
    setEditingChecklistId(item.id);
    setChecklistEditForm({
      label: item.label,
      sort_order: item.sort_order,
      is_mandatory: item.is_mandatory,
      requires_photo: item.requires_photo,
    });
  };

  const cancelChecklistEdit = () => {
    setEditingChecklistId(null);
  };

  const saveChecklistEdit = async (itemId: string) => {
    try {
      setSavingChecklistId(itemId);
      await api.put(`/compartments/checklist-items/${itemId}`, checklistEditForm);
      setEditingChecklistId(null);
      await fetchChecklist(selectedCompartment);
    } catch (error) {
      console.error('Failed to update checklist item', error);
      alert('Failed to update checklist item');
    } finally {
      setSavingChecklistId(null);
    }
  };

  return (
    <RuggedLayout title="Compartment Management">
      <div className="flex flex-col gap-6 h-full">
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <form className="rugged-card space-y-3" onSubmit={handleCreateCompartment}>
            <div className="flex items-center gap-2 border-b border-defence-800 pb-2 mb-2">
              <Plus size={16} className="text-neon-cyan" />
              <h3 className="text-xs uppercase tracking-widest text-defence-400">Create Compartment</h3>
            </div>
            <input className="w-full bg-black border border-defence-800 p-2 text-xs" placeholder="Name" value={createForm.name} onChange={(e) => setCreateForm((prev) => ({ ...prev, name: e.target.value }))} required />
            <input className="w-full bg-black border border-defence-800 p-2 text-xs" placeholder="Deck Level" value={createForm.deck_level} onChange={(e) => setCreateForm((prev) => ({ ...prev, deck_level: e.target.value }))} required />
            <input className="w-full bg-black border border-defence-800 p-2 text-xs" placeholder="Zone Code" value={createForm.zone_code} onChange={(e) => setCreateForm((prev) => ({ ...prev, zone_code: e.target.value }))} required />
            <input className="w-full bg-black border border-defence-800 p-2 text-xs" placeholder="NFC UID (optional)" value={createForm.nfc_tag_uid} onChange={(e) => setCreateForm((prev) => ({ ...prev, nfc_tag_uid: e.target.value }))} />
            <input className="w-full bg-black border border-defence-800 p-2 text-xs" type="number" min={1} placeholder="Patrol Interval Minutes" value={createForm.required_patrol_interval_mins} onChange={(e) => setCreateForm((prev) => ({ ...prev, required_patrol_interval_mins: Number(e.target.value) }))} required />
            <button className="cyber-button w-full" type="submit">Create</button>
          </form>

          <div className="rugged-card xl:col-span-2 min-h-[260px]">
            <div className="flex items-center justify-between border-b border-defence-800 pb-2 mb-3">
              <div className="flex items-center gap-2">
                <Building2 size={16} className="text-neon-green" />
                <h3 className="text-xs uppercase tracking-widest text-defence-400">Compartments</h3>
              </div>
              <button className="text-defence-400 hover:text-neon-cyan" onClick={fetchCompartments}>
                <RefreshCcw size={16} />
              </button>
            </div>

            <div className="overflow-auto max-h-72">
              <table className="w-full text-xs font-mono">
                <thead className="text-defence-500 uppercase">
                  <tr>
                    <th className="text-left py-2">Name</th>
                    <th className="text-left py-2">Deck</th>
                    <th className="text-left py-2">Zone</th>
                    <th className="text-left py-2">Interval</th>
                    <th className="text-right py-2">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-defence-800/40">
                  {loading ? (
                    <tr><td colSpan={5} className="py-6 text-center text-defence-600">Loading compartments...</td></tr>
                  ) : compartments.length === 0 ? (
                    <tr><td colSpan={5} className="py-6 text-center text-defence-600">No compartments found.</td></tr>
                  ) : (
                    compartments.map((comp) => (
                      <tr key={comp.id} className={`hover:bg-defence-800/20 ${selectedCompartment === comp.id ? 'bg-defence-800/30' : ''}`}>
                        <td className="py-2">
                          {editingCompartmentId === comp.id ? (
                            <input
                              className="w-full bg-black border border-defence-800 p-1 text-xs"
                              value={compartmentEditForm.name}
                              onChange={(e) => setCompartmentEditForm((prev) => ({ ...prev, name: e.target.value }))}
                            />
                          ) : comp.name}
                        </td>
                        <td className="py-2">
                          {editingCompartmentId === comp.id ? (
                            <input
                              className="w-full bg-black border border-defence-800 p-1 text-xs"
                              value={compartmentEditForm.deck_level}
                              onChange={(e) => setCompartmentEditForm((prev) => ({ ...prev, deck_level: e.target.value }))}
                            />
                          ) : comp.deck_level}
                        </td>
                        <td className="py-2 text-neon-cyan">
                          {editingCompartmentId === comp.id ? (
                            <input
                              className="w-full bg-black border border-defence-800 p-1 text-xs text-neon-cyan"
                              value={compartmentEditForm.zone_code}
                              onChange={(e) => setCompartmentEditForm((prev) => ({ ...prev, zone_code: e.target.value }))}
                            />
                          ) : comp.zone_code}
                        </td>
                        <td className="py-2">
                          {editingCompartmentId === comp.id ? (
                            <input
                              className="w-20 bg-black border border-defence-800 p-1 text-xs"
                              type="number"
                              min={1}
                              value={compartmentEditForm.required_patrol_interval_mins}
                              onChange={(e) => setCompartmentEditForm((prev) => ({ ...prev, required_patrol_interval_mins: Number(e.target.value) }))}
                            />
                          ) : `${comp.required_patrol_interval_mins}m`}
                        </td>
                        <td className="py-2 text-right space-x-2">
                          {editingCompartmentId === comp.id ? (
                            <>
                              <button
                                className="text-[10px] uppercase text-neon-green hover:text-green-300"
                                onClick={() => saveCompartmentEdit(comp.id)}
                                disabled={savingCompartmentId === comp.id}
                              >
                                {savingCompartmentId === comp.id ? 'Saving...' : 'Save'}
                              </button>
                              <button className="text-[10px] uppercase text-defence-400 hover:text-white" onClick={cancelCompartmentEdit}>Cancel</button>
                            </>
                          ) : (
                            <>
                              <button className="text-[10px] uppercase text-defence-400 hover:text-neon-cyan" onClick={() => setSelectedCompartment(comp.id)}>Checklist</button>
                              <button className="text-[10px] uppercase text-neon-amber hover:text-amber-300" onClick={() => beginCompartmentEdit(comp)}>Edit</button>
                              <button className="text-[10px] uppercase text-red-400 hover:text-red-300" onClick={() => handleDeactivateCompartment(comp.id)}>Deactivate</button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="rugged-card flex-1 min-h-0">
          <div className="flex items-center gap-2 border-b border-defence-800 pb-2 mb-3">
            <ListChecks size={16} className="text-neon-amber" />
            <h3 className="text-xs uppercase tracking-widest text-defence-400">Checklist Items</h3>
          </div>

          {!selectedCompartment ? (
            <p className="text-defence-600 text-sm">Select a compartment to manage checklist items.</p>
          ) : (
            <>
              <form className="grid grid-cols-1 md:grid-cols-5 gap-2 mb-4" onSubmit={handleAddChecklistItem}>
                <input className="md:col-span-2 bg-black border border-defence-800 p-2 text-xs" placeholder="Checklist Label" value={checklistForm.label} onChange={(e) => setChecklistForm((prev) => ({ ...prev, label: e.target.value }))} required />
                <input className="bg-black border border-defence-800 p-2 text-xs" type="number" min={1} placeholder="Sort" value={checklistForm.sort_order} onChange={(e) => setChecklistForm((prev) => ({ ...prev, sort_order: Number(e.target.value) }))} />
                <label className="flex items-center gap-2 text-xs text-defence-400 border border-defence-800 px-2">
                  <input type="checkbox" checked={checklistForm.is_mandatory} onChange={(e) => setChecklistForm((prev) => ({ ...prev, is_mandatory: e.target.checked }))} /> Mandatory
                </label>
                <label className="flex items-center gap-2 text-xs text-defence-400 border border-defence-800 px-2">
                  <input type="checkbox" checked={checklistForm.requires_photo} onChange={(e) => setChecklistForm((prev) => ({ ...prev, requires_photo: e.target.checked }))} /> Photo
                </label>
                <button className="cyber-button md:col-span-5" type="submit">Add Checklist Item</button>
              </form>

              <div className="overflow-auto max-h-56">
                <table className="w-full text-xs font-mono">
                  <thead className="text-defence-500 uppercase">
                    <tr>
                      <th className="text-left py-2">Label</th>
                      <th className="text-left py-2">Sort</th>
                      <th className="text-left py-2">Mandatory</th>
                      <th className="text-left py-2">Photo</th>
                      <th className="text-right py-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-defence-800/40">
                    {checklist.length === 0 ? (
                      <tr><td colSpan={5} className="py-4 text-center text-defence-600">No checklist items.</td></tr>
                    ) : (
                      checklist.map((item) => (
                        <tr key={item.id}>
                          <td className="py-2">
                            {editingChecklistId === item.id ? (
                              <input
                                className="w-full bg-black border border-defence-800 p-1 text-xs"
                                value={checklistEditForm.label}
                                onChange={(e) => setChecklistEditForm((prev) => ({ ...prev, label: e.target.value }))}
                              />
                            ) : item.label}
                          </td>
                          <td className="py-2">
                            {editingChecklistId === item.id ? (
                              <input
                                className="w-16 bg-black border border-defence-800 p-1 text-xs"
                                type="number"
                                min={1}
                                value={checklistEditForm.sort_order}
                                onChange={(e) => setChecklistEditForm((prev) => ({ ...prev, sort_order: Number(e.target.value) }))}
                              />
                            ) : item.sort_order}
                          </td>
                          <td className="py-2">
                            {editingChecklistId === item.id ? (
                              <input
                                type="checkbox"
                                checked={checklistEditForm.is_mandatory}
                                onChange={(e) => setChecklistEditForm((prev) => ({ ...prev, is_mandatory: e.target.checked }))}
                              />
                            ) : (item.is_mandatory ? 'Yes' : 'No')}
                          </td>
                          <td className="py-2">
                            {editingChecklistId === item.id ? (
                              <input
                                type="checkbox"
                                checked={checklistEditForm.requires_photo}
                                onChange={(e) => setChecklistEditForm((prev) => ({ ...prev, requires_photo: e.target.checked }))}
                              />
                            ) : (item.requires_photo ? 'Yes' : 'No')}
                          </td>
                          <td className="py-2 text-right">
                            {editingChecklistId === item.id ? (
                              <>
                                <button
                                  className="text-[10px] uppercase text-neon-green hover:text-green-300 mr-2"
                                  onClick={() => saveChecklistEdit(item.id)}
                                  disabled={savingChecklistId === item.id}
                                >
                                  {savingChecklistId === item.id ? 'Saving...' : 'Save'}
                                </button>
                                <button className="text-[10px] uppercase text-defence-400 hover:text-white" onClick={cancelChecklistEdit}>
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <>
                                <button className="text-neon-amber hover:text-amber-300 mr-2 text-[10px] uppercase" onClick={() => beginChecklistEdit(item)}>
                                  Edit
                                </button>
                                <button className="text-red-400 hover:text-red-300" onClick={() => handleDeleteChecklistItem(item.id)}>
                                  <Trash2 size={14} className="inline" />
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </RuggedLayout>
  );
};

export default CompartmentsPage;
