import { useEffect, useId, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../../../api/axiosConfig';
import { fmtVal } from '../utils';

const inputClass = 'w-full rounded-lg border border-outline-variant bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40';
const limaDate = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date());
const displayDate = (date) => date?.split('-').reverse().join('/');

const ReadingInput = ({ name, label, value, step = '0.01' }) => (
  <label className="block space-y-1 text-sm font-medium">
    <span>{label}</span>
    <input className={inputClass} name={name} type="number" min="0" step={step} defaultValue={value ?? ''} required />
  </label>
);

export function MeterConnectionModal({ mode, meter, reading, period, onClose, onSaved }) {
  const dialog = useRef(null);
  const titleId = useId();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const historyMode = mode === 'history';
  const cut = mode === 'cut';
  const timeOfUse = ['Hora Punta', 'Tiempo Real'].includes(meter.tipo);
  const url = `/medidores/${meter.id}/conexion`;
  const title = historyMode ? 'Historial de conexión' : cut ? 'Registrar corte' : 'Registrar reconexión';
  const today = limaDate();
  const periodStart = cut ? period?.fecha_inicio?.slice(0, 10) : undefined;
  const periodEnd = cut ? period?.fecha_fin?.slice(0, 10) : undefined;
  const maxDate = periodEnd && periodEnd < today ? periodEnd : today;
  const canSave = !periodStart || periodStart <= maxDate;

  const { data: history = [], isPending, isError, refetch } = useQuery({
    queryKey: ['medidor-conexion', meter.id],
    queryFn: () => api.get(url).then(({ data }) => data),
    enabled: historyMode,
  });

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  const save = async (event) => {
    event.preventDefault();
    if (saving) return;
    const values = new FormData(event.currentTarget);
    const payload = { tipo: cut ? 'CORTE' : 'RECONEXION', fecha_efectiva: values.get('fecha_efectiva') };
    if (cut) {
      payload.periodo_id = Number(period.id);
      payload.motivo = values.get('motivo');
      payload.lectura_final = Number(values.get('lectura_final'));
      if (timeOfUse) {
        payload.lectura_final_punta = Number(values.get('lectura_final_punta'));
        payload.factor_potencia = Number(values.get('factor_potencia'));
        payload.max_demanda_fuera_punta = Number(values.get('max_demanda_fuera_punta'));
        payload.max_demanda_punta = Number(values.get('max_demanda_punta'));
      }
    }
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post(url, payload);
      onSaved(data);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'No se pudo guardar el movimiento. Intente nuevamente.');
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); if (!saving) onClose(); }}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-hidden rounded-2xl border border-outline-variant bg-surface p-0 text-on-surface shadow-2xl backdrop:bg-black/60 open:flex open:flex-col"
    >
      <header className="shrink-0 border-b border-outline-variant px-5 py-4">
        <h2 id={titleId} className="text-lg font-bold">{title}</h2>
        <p className="mt-1 text-sm text-on-surface-variant">{meter.propietario} · Medidor {meter.num_serie}</p>
      </header>
      {historyMode ? (
        <div className="min-h-0 space-y-3 overflow-y-auto p-5">
          {isPending && <p role="status">Cargando historial…</p>}
          {isError && <p role="alert">No se pudo cargar el historial. <button type="button" className="font-bold text-primary" onClick={() => refetch()}>Reintentar</button></p>}
          {!isPending && !isError && history.length === 0 && <p className="text-sm">Este medidor aún no tiene movimientos de conexión.</p>}
          <ul className="divide-y divide-outline-variant/60 text-sm">
            {history.map((movement) => (
              <li key={movement.id} className="space-y-1 py-3">
                <p className="font-bold">{movement.tipo === 'CORTE' ? 'Corte' : 'Reconexión'} · {displayDate(movement.fecha_efectiva)}</p>
                <p className="text-on-surface-variant">Registrado por {movement.registrado_por}</p>
                {movement.periodo && <p>Periodo {movement.periodo}</p>}
                {movement.motivo && <p className="break-words">{movement.motivo}</p>}
                {movement.lectura_final != null && <p>Lectura final {fmtVal(movement.lectura_final)} kWh</p>}
                {movement.lectura_final_punta != null && <p>Hora punta {fmtVal(movement.lectura_final_punta)} kWh</p>}
              </li>
            ))}
          </ul>
          <div className="flex justify-end"><button type="button" className="rounded-lg border border-outline-variant px-4 py-2 text-sm font-bold" onClick={onClose}>Cerrar</button></div>
        </div>
      ) : (
        <form onSubmit={save} className="flex min-h-0 flex-col">
          <fieldset className="min-h-0 space-y-4 overflow-y-auto px-5 py-4" disabled={saving}>
            {cut && <p className="text-sm text-on-surface-variant">Periodo {period.mes_anio}. Registre el corte una vez ejecutado en campo.</p>}
            <label className="block space-y-1 text-sm font-medium">
              <span>Fecha {cut ? 'de corte' : 'de reconexión'}</span>
              <input className={inputClass} name="fecha_efectiva" type="date" min={periodStart} max={maxDate} defaultValue={canSave && today === maxDate ? today : ''} required />
            </label>
            {cut && (
              <>
                <label className="block space-y-1 text-sm font-medium">
                  <span>Motivo de corte</span>
                  <textarea className={inputClass} name="motivo" maxLength={255} rows={2} required />
                </label>
                <ReadingInput name="lectura_final" label={timeOfUse ? 'Lectura final fuera de punta (kWh)' : 'Lectura final (kWh)'} value={reading?.lectura_actual} />
                {timeOfUse && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <ReadingInput name="lectura_final_punta" label="Lectura final en hora punta (kWh)" value={reading?.lectura_actual_punta} />
                    <ReadingInput name="factor_potencia" label="Energía reactiva (kVARh)" value={reading?.factor_potencia} step="0.0001" />
                    <ReadingInput name="max_demanda_fuera_punta" label="Demanda fuera de punta (kW)" value={reading?.max_demanda_fuera_punta} />
                    <ReadingInput name="max_demanda_punta" label="Demanda en hora punta (kW)" value={reading?.max_demanda_punta} />
                  </div>
                )}
              </>
            )}
            {!canSave && <p className="text-sm text-error">El periodo seleccionado aún no ha empezado.</p>}
            {error && <p role="alert" className="rounded-lg bg-error/10 px-3 py-2 text-sm text-error">{error}</p>}
          </fieldset>
          <footer className="flex shrink-0 justify-end gap-2 border-t border-outline-variant px-5 py-4">
            <button type="button" className="rounded-lg border border-outline-variant px-4 py-2 text-sm font-bold" disabled={saving} onClick={onClose}>Cancelar</button>
            <button type="submit" className={`rounded-lg px-4 py-2 text-sm font-bold text-white disabled:opacity-50 ${cut ? 'bg-error' : 'bg-primary'}`} disabled={saving || !canSave}>
              {saving ? 'Guardando…' : title}
            </button>
          </footer>
        </form>
      )}
    </dialog>
  );
}
