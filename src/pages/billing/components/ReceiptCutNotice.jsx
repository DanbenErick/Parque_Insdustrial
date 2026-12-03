import { Link } from 'react-router-dom';
import { receiptHasCutNotice } from '../billingUtils';

export default function ReceiptCutNotice({ receipt, today, canRegisterCut }) {
  if (!receiptHasCutNotice(receipt, today)) return null;

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-bold text-error">
      <span className="inline-flex items-center gap-1 rounded bg-error/10 px-1.5 py-0.5">
        <span aria-hidden="true" className="material-symbols-outlined text-[14px]" translate="no">warning</span>
        Aviso de corte
      </span>
      {canRegisterCut && (
        <Link to={`/manual_billing?medidor=${receipt.medidor_conexion_id}`} className="underline underline-offset-2 hover:no-underline">
          Ir a registrar corte
        </Link>
      )}
    </div>
  );
}
