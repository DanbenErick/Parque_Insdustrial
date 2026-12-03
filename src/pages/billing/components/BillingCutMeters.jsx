import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { medidoresQueryOptions } from '../../../api/queryOptions';
import Badge from '../../../components/ui/Badge';
import { isMeterCut } from '../../../utils/meterStatus';

export default function BillingCutMeters() {
  const [search, setSearch] = useState('');
  const { data: meters = [], isPending, isError, refetch } = useQuery(medidoresQueryOptions({ estado_conexion: 'CORTADO' }));
  const term = search.trim().toLowerCase();
  const matches = meters.filter(meter => isMeterCut(meter) && [meter.num_serie, meter.propietario, meter.documento_identidad, meter.direccion, meter.socio_direccion]
    .some(value => String(value ?? '').toLowerCase().includes(term)));

  return (
    <section aria-labelledby="billing-cut-meters" aria-busy={isPending} className="overflow-hidden rounded-lg border border-outline-variant bg-surface shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant bg-surface-container-lowest px-4 py-3">
        <h3 id="billing-cut-meters" className="text-base font-bold text-on-surface">Medidores cortados</h3>
        <input
          type="search"
          aria-label="Buscar medidor cortado"
          value={search}
          onChange={event => setSearch(event.target.value)}
          placeholder="Buscar socio o medidor…"
          className="w-full rounded-md border border-outline-variant bg-white px-3 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary sm:w-64"
        />
      </div>
      {isPending && <p role="status" className="p-6 text-center text-sm text-on-surface-variant">Cargando medidores cortados…</p>}
      {isError && (
        <p role="alert" className="p-6 text-center text-sm text-error">
          No se pudieron cargar los medidores cortados. <button type="button" onClick={() => refetch()} className="font-bold underline">Reintentar</button>
        </p>
      )}
      {!isPending && !isError && matches.length === 0 && (
        <p className="p-6 text-center text-sm text-on-surface-variant">{term ? 'No se encontraron medidores cortados con esa búsqueda.' : 'No hay medidores con corte vigente.'}</p>
      )}
      {matches.length > 0 && (
        <ul className="max-h-[60vh] divide-y divide-outline-variant/60 overflow-y-auto">
          {matches.map(meter => (
            <li key={meter.id} className="grid items-start gap-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(9rem,auto)_minmax(8rem,auto)] sm:items-center sm:gap-6">
              <div className="min-w-0">
                <p className="break-words text-sm font-bold text-on-surface">{meter.propietario}</p>
                <p className="break-words text-xs text-on-surface-variant">{meter.direccion || meter.socio_direccion || 'Sin dirección'}</p>
              </div>
              <p className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-data-mono font-bold text-on-surface">{meter.num_serie}</span>
                <Badge variant="error">Cortado</Badge>
              </p>
              {meter.fecha_corte_suministro && (
                <p className="text-xs text-on-surface-variant sm:text-right">Corte del {meter.fecha_corte_suministro}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
