import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import api from '../../api/axiosConfig';
import { ExcelIcon } from '../../components/ui/ExcelIcon';
import { useAuth } from '../../context/AuthContext';
import { formatCalendarDate } from '../../utils/calendarDate';
import { downloadBlob, MIME_TYPES } from '../../utils/downloadFile';
import { formatPeriodo } from '../socio/formatPeriodo';

const REPORTS_API = '/reportes-fiscales';
const REPORTS = {
  pagos: {
    title: 'Pagos',
    icon: 'payments',
    totalLabel: 'Total recaudado',
    totalKey: 'totalRecaudado',
    countKey: 'totalPagos',
    countLabel: 'pagos registrados',
    dateLabel: 'Fecha de pago',
    detailLabel: 'Detalle del pago',
    amountLabel: 'Monto pagado',
  },
  facturacion: {
    title: 'Facturación',
    icon: 'receipt_long',
    totalLabel: 'Total facturado',
    totalKey: 'totalFacturado',
    countKey: 'totalFacturas',
    countLabel: 'recibos emitidos',
    dateLabel: 'Fecha de emisión',
    detailLabel: 'Estado',
    amountLabel: 'Monto facturado',
  },
};

const currency = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' });
const number = new Intl.NumberFormat('es-PE');
const card = 'rounded-2xl border border-outline-variant/60 bg-surface shadow-sm';
const button = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-outline-variant px-3 py-2 text-sm font-semibold hover:border-primary hover:bg-primary/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50';

async function getReportData(path, signal, params) {
  const { data } = await api.get(`${REPORTS_API}/${path}`, { params, signal });
  return data;
}

function ReportIcon({ children }) {
  return <span aria-hidden="true" translate="no" className="material-symbols-outlined text-[20px]">{children}</span>;
}

function LoadError({ message, onRetry }) {
  return (
    <div className="flex flex-wrap items-center gap-3 p-4 text-sm" role="alert">
      <span className="text-error">{message}</span>
      <button type="button" className={button} onClick={onRetry}>Reintentar</button>
    </div>
  );
}

function ReportDownload({ type, period }) {
  const { isPending, mutate } = useMutation({
    mutationFn: (selectedPeriod) => api.get(`${REPORTS_API}/${type}/excel`, {
      params: { periodo: selectedPeriod },
      responseType: 'blob',
    }),
  });

  const handleDownload = () => {
    mutate(period, {
      onSuccess: ({ data }, selectedPeriod) => {
        const filenamePeriod = selectedPeriod.replace(/[^a-z0-9-]+/gi, '_');
        downloadBlob(data, `reporte_${type}_${filenamePeriod}.xlsx`, MIME_TYPES.EXCEL);
      },
      onError: () => toast.error(`No se pudo descargar el reporte de ${REPORTS[type].title.toLowerCase()}.`),
    });
  };

  return (
    <button type="button" className={`${button} text-primary`} disabled={!period || isPending} onClick={handleDownload}>
      <ExcelIcon className="h-4 w-4" />
      {isPending ? 'Generando Excel…' : `Excel de ${REPORTS[type].title.toLowerCase()}`}
    </button>
  );
}

function ReportSummary({ period, userId }) {
  const summary = useQuery({
    queryKey: ['fiscal', userId, 'resumen', period],
    queryFn: ({ signal }) => getReportData('resumen', signal, { periodo: period }),
  });

  if (summary.isError && !summary.data) {
    return <div className={card}><LoadError message="No se pudo cargar el resumen." onRetry={() => summary.refetch()} /></div>;
  }

  return (
    <dl className="grid gap-3 sm:grid-cols-2 sm:gap-4" aria-busy={summary.isPending}>
      {Object.values(REPORTS).map((report) => (
        <div key={report.totalKey} className={`${card} flex items-start gap-4 p-4 sm:p-5`}>
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
            <ReportIcon>{report.icon}</ReportIcon>
          </div>
          <div>
            <dt className="text-sm font-medium text-on-surface-variant">{report.totalLabel}</dt>
            <dd className="mt-1 text-xl font-bold tabular-nums text-on-surface sm:text-2xl">
              {summary.data ? currency.format(summary.data[report.totalKey]) : '—'}
            </dd>
            {summary.data && (
              <dd className="mt-1 text-xs text-on-surface-variant">
                {number.format(summary.data[report.countKey])} {report.countLabel}
              </dd>
            )}
          </div>
        </div>
      ))}
    </dl>
  );
}

function ReportTable({ type, period, userId }) {
  const [page, setPage] = useState(1);
  const report = REPORTS[type];
  const { data, isError, isPending, refetch } = useQuery({
    queryKey: ['fiscal', userId, type, period, page],
    queryFn: ({ signal }) => getReportData(type, signal, { periodo: period, page }),
  });

  const rows = data?.data ?? [];
  const hasNextPage = data?.hasMore;

  return (
    <div aria-busy={isPending}>
      {isPending && <p className="px-4 py-10 text-center text-sm text-on-surface-variant" role="status">Cargando {report.title.toLowerCase()}…</p>}
      {isError && !data && <LoadError message="No se pudo cargar el detalle del reporte." onRetry={() => refetch()} />}
      {data && (rows.length ? (
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{report.title} de {formatPeriodo(period)}</caption>
          <thead className="border-b border-outline-variant/50 bg-surface-container-low text-xs text-on-surface-variant">
            <tr>
              <th scope="col" className="px-4 py-3 sm:px-5">Socio y comprobante</th>
              <th scope="col" className="hidden px-4 py-3 sm:table-cell">{report.dateLabel}</th>
              <th scope="col" className="hidden px-4 py-3 sm:table-cell">{report.detailLabel}</th>
              <th scope="col" className="px-4 py-3 text-right sm:px-5">{report.amountLabel}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/45">
            {rows.map((row) => (
              <tr key={row.id}>
                <th scope="row" className="break-words px-4 py-3 text-left font-semibold sm:px-5">
                  {row.socio}
                  <span className="mt-0.5 block break-all text-xs font-normal text-on-surface-variant">{row.comprobante || 'Sin número'}</span>
                  <span className="mt-1 block text-xs font-normal text-on-surface-variant sm:hidden">{formatCalendarDate(row.fecha)} · {row.detalle || '—'}</span>
                </th>
                <td className="hidden whitespace-nowrap px-4 py-3 tabular-nums text-on-surface-variant sm:table-cell">{formatCalendarDate(row.fecha)}</td>
                <td className="hidden break-words px-4 py-3 text-on-surface-variant sm:table-cell">{row.detalle || '—'}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums sm:px-5">{currency.format(row.monto)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="px-4 py-10 text-center text-sm text-on-surface-variant" role="status">
          {page === 1 ? 'No hay registros para este período.' : 'No hay registros en esta página.'}
        </p>
      ))}
      {(page > 1 || hasNextPage) && (
        <nav aria-label={`Paginación de ${report.title.toLowerCase()}`} className="flex flex-wrap items-center justify-end gap-2 border-t border-outline-variant/50 p-3">
          <button type="button" className={button} disabled={page === 1 || isPending} onClick={() => setPage(page - 1)}>Anterior</button>
          <span className="px-2 text-xs text-on-surface-variant" aria-live="polite">Página {number.format(page)}</span>
          <button type="button" className={button} disabled={!hasNextPage || isPending} onClick={() => setPage(page + 1)}>Siguiente</button>
        </nav>
      )}
    </div>
  );
}

export default function FiscalReportsPage() {
  const { user, logout } = useAuth();
  const [selectedPeriod, setSelectedPeriod] = useState('');
  const [type, setType] = useState('pagos');
  const periods = useQuery({
    queryKey: ['fiscal', user.id, 'periodos'],
    queryFn: ({ signal }) => getReportData('periodos', signal),
  });
  const availablePeriods = periods.data ?? [];
  const period = availablePeriods.includes(selectedPeriod) ? selectedPeriod : availablePeriods[0];

  return (
    <div className="min-h-[100dvh] bg-background text-on-surface">
      <header className="border-b border-outline-variant/60 bg-surface">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <img src="/logo-192.png" alt="" width="40" height="40" className="h-10 w-10 shrink-0 object-contain" />
            <p className="text-sm font-bold leading-snug sm:text-base">Parque Industrial</p>
          </div>
          <button type="button" className={`${button} shrink-0 text-on-surface-variant`} onClick={logout}>
            <ReportIcon>logout</ReportIcon>
            Cerrar sesión
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:space-y-5 sm:px-6 sm:py-8">
        <h1 className="text-2xl font-bold sm:text-3xl">Reporte fiscal</h1>
        <div className={`${card} grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(14rem,19rem)_1fr] lg:items-end`}>
          <label className="grid gap-1.5 text-sm font-semibold">
            Período de facturación
            <select
              className="min-h-10 w-full rounded-lg border border-outline-variant bg-surface text-sm focus:border-primary focus:ring-primary disabled:opacity-60"
              value={period ?? ''}
              disabled={!availablePeriods.length}
              onChange={(event) => setSelectedPeriod(event.target.value)}
            >
              {!availablePeriods.length && <option value="">{periods.isPending ? 'Cargando períodos…' : 'Sin períodos disponibles'}</option>}
              {availablePeriods.map((value) => <option key={value} value={value}>{formatPeriodo(value)}</option>)}
            </select>
          </label>
          <div className="flex flex-wrap gap-2 lg:justify-end" role="group" aria-label="Descargar reportes">
            <ReportDownload type="pagos" period={period} />
            <ReportDownload type="facturacion" period={period} />
          </div>
        </div>

        {periods.isError && !period && (
          <div className={card}><LoadError message="No se pudieron cargar los períodos." onRetry={() => periods.refetch()} /></div>
        )}
        {periods.isSuccess && !period && <p className={`${card} p-5 text-sm text-on-surface-variant`}>Aún no hay períodos de facturación registrados.</p>}
        {period && (
          <>
            <ReportSummary period={period} userId={user.id} />
            <section aria-label="Detalle del reporte" className={`${card} overflow-hidden`}>
              <div className="flex flex-wrap items-center gap-2 border-b border-outline-variant/60 p-3" role="group" aria-label="Tipo de reporte">
                {Object.entries(REPORTS).map(([value, report]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={type === value}
                    onClick={() => setType(value)}
                    className={`${button} ${type === value ? 'border-primary bg-primary text-on-primary hover:bg-primary' : 'border-transparent text-on-surface-variant'}`}
                  >
                    <ReportIcon>{report.icon}</ReportIcon>
                    {report.title}
                  </button>
                ))}
              </div>
              <ReportTable key={`${period}/${type}`} type={type} period={period} userId={user.id} />
            </section>
          </>
        )}
      </main>
    </div>
  );
}
