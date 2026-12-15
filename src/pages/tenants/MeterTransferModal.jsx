import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import api from '../../api/axiosConfig';
import { fetchAllPages } from '../../api/fetchAllPages';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';

const localToday = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const MeterTransferModal = ({ meter, currentOwner, onClose, onTransferred }) => {
  useBodyScrollLock(true);
  const [members, setMembers] = useState([]);
  const [history, setHistory] = useState([]);
  const [selectedMember, setSelectedMember] = useState('');
  const [fecha, setFecha] = useState(localToday);
  const [motivo, setMotivo] = useState('Venta del terreno');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchAllPages('/usuarios', { rol_id: 3 }),
      api.get(`/medidores/${meter.id}/traspasos`).then(({ data }) => data),
    ]).then(([rows, movements]) => {
      if (!active) return;
      setMembers(rows.filter((row) => Number(row.id) !== Number(currentOwner.id)));
      setHistory(movements || []);
    }).catch((error) => {
      if (active) setLoadError(error.message || 'No se pudieron cargar los socios y el historial.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [meter.id, currentOwner.id]);

  const filteredMembers = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return members;
    return members.filter((member) => `${member.nombre_razonsocial} ${member.documento_identidad}`.toLowerCase().includes(term));
  }, [members, search]);

  const submit = async (event) => {
    event.preventDefault();
    if (!selectedMember) return toast.error('Selecciona al nuevo socio.');
    setSaving(true);
    try {
      const { data } = await api.post(`/medidores/${meter.id}/traspasos`, {
        socio_nuevo_id: Number(selectedMember),
        fecha_efectiva: fecha,
        motivo,
      });
      toast.success(`Medidor ${data.num_serie} transferido a ${data.socio_nuevo}.`);
      await onTransferred();
    } catch (error) {
      toast.error(error.message || 'No se pudo transferir el medidor.');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[140] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="meter-transfer-title" className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-outline-variant bg-white shadow-2xl">
        <header className="flex items-start justify-between border-b border-outline-variant/60 px-5 py-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-primary">Traspaso de suministro</p>
            <h2 id="meter-transfer-title" className="mt-1 text-lg font-bold text-on-surface">Medidor {meter.num_serie}</h2>
            <p className="mt-1 text-xs text-on-surface-variant">Actual: {currentOwner.nombre_razonsocial}</p>
          </div>
          <button type="button" onClick={onClose} disabled={saving} aria-label="Cerrar" className="rounded-full p-1.5 text-on-surface-variant hover:bg-surface-container"><span className="material-symbols-outlined" translate="no">close</span></button>
        </header>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
          <section className="rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-xs leading-relaxed text-blue-900">
            Se conservará el mismo número de serie y el historial del medidor. Los recibos ya emitidos seguirán asociados al socio que los recibió.
          </section>
          {loadError && <p className="rounded-lg bg-error/10 p-3 text-sm text-error">{loadError}</p>}
          <form id="meter-transfer-form" onSubmit={submit} className="space-y-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-on-surface-variant">Buscar nuevo socio</span>
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nombre o documento" className="w-full rounded-lg border border-outline-variant px-3 py-2 text-sm focus:border-primary focus:outline-none" />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-on-surface-variant">Nuevo socio</span>
              <select required value={selectedMember} onChange={(event) => setSelectedMember(event.target.value)} disabled={loading || Boolean(loadError)} className="w-full rounded-lg border border-outline-variant bg-white px-3 py-2 text-sm focus:border-primary focus:outline-none">
                <option value="">{loading ? 'Cargando socios…' : 'Selecciona un socio'}</option>
                {filteredMembers.map((member) => <option key={member.id} value={member.id}>{member.nombre_razonsocial} · {member.documento_identidad}</option>)}
              </select>
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-on-surface-variant">Fecha efectiva</span>
                <input type="date" required max={localToday()} value={fecha} onChange={(event) => setFecha(event.target.value)} className="w-full rounded-lg border border-outline-variant px-3 py-2 text-sm focus:border-primary focus:outline-none" />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-on-surface-variant">Motivo</span>
                <input maxLength={255} value={motivo} onChange={(event) => setMotivo(event.target.value)} className="w-full rounded-lg border border-outline-variant px-3 py-2 text-sm focus:border-primary focus:outline-none" />
              </label>
            </div>
            <p className="text-[11px] leading-relaxed text-on-surface-variant">La lectura más reciente quedará registrada como lectura de cierre para el socio anterior.</p>
          </form>

          <section>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-on-surface-variant">Historial de traspasos</h3>
            {loading ? <p className="text-xs text-on-surface-variant">Cargando historial…</p> : history.length > 0 ? (
              <ol className="space-y-2">
                {history.map((movement) => <li key={movement.id} className="rounded-lg border border-outline-variant/60 px-3 py-2 text-xs">
                  <div className="flex items-center justify-between gap-3"><span className="font-semibold text-on-surface">{movement.socio_anterior} → {movement.socio_nuevo}</span><time className="shrink-0 text-on-surface-variant">{movement.fecha_efectiva}</time></div>
                  <p className="mt-1 text-on-surface-variant">Lectura de cierre: {movement.lectura_cierre ?? '—'}{movement.lectura_cierre_punta != null ? ` · Punta ${movement.lectura_cierre_punta}` : ''}{movement.motivo ? ` · ${movement.motivo}` : ''}</p>
                  <p className="mt-1 text-[10px] text-on-surface-variant/80">Registrado por {movement.registrado_por}</p>
                </li>)}
              </ol>
            ) : <p className="text-xs text-on-surface-variant">Este medidor aún no tiene traspasos registrados.</p>}
          </section>
        </div>

        <footer className="flex justify-end gap-2 border-t border-outline-variant/60 bg-surface-container-lowest px-5 py-3">
          <button type="button" onClick={onClose} disabled={saving} className="rounded-lg border border-outline-variant px-4 py-2 text-sm font-semibold text-on-surface-variant hover:bg-surface-container">Cancelar</button>
          <button type="submit" form="meter-transfer-form" disabled={saving || loading || Boolean(loadError)} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-white hover:bg-primary/90 disabled:opacity-50"><span className="material-symbols-outlined text-[18px]" translate="no">swap_horiz</span>{saving ? 'Transfiriendo…' : 'Confirmar traspaso'}</button>
        </footer>
      </div>
    </div>,
    document.body
  );
};

export default MeterTransferModal;
