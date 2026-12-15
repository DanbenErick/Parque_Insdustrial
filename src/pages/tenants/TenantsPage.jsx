import  { lazy, Suspense, useState, useEffect, useMemo, useCallback } from 'react';
import { toast } from 'sonner';
import api from '../../api/axiosConfig';
import { useTenants } from './hooks/useTenants';

import { exportToExcel, generatePDFPreview } from './tenantExportService';
import TenantKPICards from './TenantKPICards';
import TenantFormModal from './TenantFormModal';
import TenantDetailDrawer from './TenantDetailDrawer';
import ConfirmActionModal from '../../components/ui/ConfirmActionModal';
import PdfPreviewModal from '../../components/ui/PdfPreviewModal';
import LoadingCurtain from '../../components/ui/LoadingCurtain';
import TenantDirectory from './components/TenantDirectory';
import { useFloatingActionMenu } from '../../hooks/useFloatingActionMenu';
import TenantActionMenu from './components/TenantActionMenu';
import { isMeterCut, isMeterOperative } from '../../utils/meterStatus';

const TenantImportModal = lazy(() => import('./TenantImportModal'));

const INITIAL_FORM = {
  nombre_razonsocial: '',
  documento_identidad: '',
  actividad: 'General',
  correo: '',
  telefono: '',
  clave_acceso: '',
  medidores: [{ num_serie: '', tipo: 'Normal', direccion: '' }]
};

const TenantsAndSectors = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filterEstado, setFilterEstado] = useState('Todos');
  const [filterRubro, setFilterRubro] = useState('Todos');
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 350);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const {
    tenants,
    isLoadingTenants: isLoading,
    isFetchingTenants,
    pagination,
    globalStats,
    refetchAll,
  } = useTenants({
    search: debouncedSearch,
    estado: filterEstado === 'Todos' ? '' : filterEstado.toLowerCase(),
    rubro: filterRubro === 'Todos' ? '' : filterRubro,
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const { actionMenu, setActionMenu, openActionMenu } = useFloatingActionMenu({ menuHeight: 250 });

  // Modals / Drawers state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [confirmModal, setConfirmModal] = useState({ show: false, user: null, specificMedidor: null, isActivating: false });
  const [resetPasswordModal, setResetPasswordModal] = useState({ show: false, tenant: null });
  const [temporaryPassword, setTemporaryPassword] = useState(null);
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [drawerTenant, setDrawerTenant] = useState(null);

  const [isSavingToggle, setIsSavingToggle] = useState(false);
  const [pdfBlobUrl, setPdfBlobUrl] = useState(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  const [editId, setEditId] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [, setErrors] = useState({});

  const handleRegister = useCallback(async (data) => {
    setIsSubmitting(true);
    try {
      const originalTenant = editId ? tenants.find(t => Number(t.id) === Number(editId)) : null;
      // Si estamos editando un socio, es posible que estemos viendo solo un medidor en pantalla.
      // Debemos preservar los demás medidores que no están en el formulario para que no se borren en el backend.
      let finalMedidores = data.medidores.map(m => ({ ...m, id: m.medidor_id }));
      if (editId) {
        if (originalTenant && originalTenant.parsedMedidores) {
           const formIds = finalMedidores.map(m => m.id);
           const hiddenMedidores = originalTenant.parsedMedidores.filter(om => !formIds.includes(om.id));
           finalMedidores = [...finalMedidores, ...hiddenMedidores];
        }
      }

      const payload = {
        ...data,
        cargo_representante: data.nombre_razonsocial, // backend fallback
        direccion: finalMedidores.length > 0 && finalMedidores[0].direccion ? finalMedidores[0].direccion : '-', // backend fallback
        rol_id: 3,
        actividad_rubro: data.actividad || 'General',
        medidores: finalMedidores // Restaurar medidores completos
      };

      if (editId) {
        if (!data.clave_acceso) delete payload.clave_acceso;
        await api.put(`/usuarios/${editId}`, payload);
        toast.success("Socio actualizado con éxito");
        if (data.clave_acceso) {
          setTemporaryPassword({
            name: data.nombre_razonsocial,
            username: data.username || originalTenant?.username || '',
            phone: data.telefono || originalTenant?.telefono || '',
            value: data.clave_acceso,
          });
        }
      } else {
        const { data: createdUser } = await api.post('/usuarios', payload);
        setTemporaryPassword({
          name: data.nombre_razonsocial,
          username: createdUser.username || '',
          phone: data.telefono || '',
          value: payload.clave_acceso,
        });
      }
      setIsModalOpen(false);
      refetchAll(); // Refetch usando React Query
      setFormData(INITIAL_FORM);
      setEditId(null);
    } catch (error) {
      toast.error(error.message || "Error al procesar la solicitud", { duration: 6000 });
    } finally {
      setIsSubmitting(false);
    }
  }, [editId, tenants, refetchAll]);

  const handleResetPassword = useCallback((tenant) => {
    setResetPasswordModal({ show: true, tenant });
  }, []);

  const executeResetPassword = useCallback(async () => {
    const tenant = resetPasswordModal.tenant;
    if (!tenant) return;

    setIsResettingPassword(true);
    try {
      const { data } = await api.post(`/usuarios/${tenant.id}/reset-password`);
      setTemporaryPassword({
        name: tenant.nombre_razonsocial,
        username: tenant.username || '',
        phone: tenant.telefono || '',
        value: data.newPassword,
      });
      setResetPasswordModal({ show: false, tenant: null });
    } catch {
      toast.error('Error al restablecer contraseña');
    } finally {
      setIsResettingPassword(false);
    }
  }, [resetPasswordModal]);

  const handleWhatsApp = useCallback((tenant) => {
    if (!tenant.telefono) return toast.error('El usuario no tiene número de teléfono registrado.');
    let phone = tenant.telefono.replace(/\s+/g, '');
    if (!phone.startsWith('+')) {
      if (phone.length === 9) phone = '51' + phone;
    } else {
      phone = phone.replace('+', '');
    }
    window.open(`https://api.whatsapp.com/send?phone=${phone}`, '_blank');
  }, []);

  const handleSendCredentialsWhatsApp = useCallback((credentials) => {
    const phoneDigits = String(credentials.phone || '').replace(/\D/g, '');
    const phone = phoneDigits.length === 9 ? `51${phoneDigits}` : phoneDigits;
    if (!phone || phone.length < 9) {
      return toast.error('El socio no tiene un teléfono válido registrado.');
    }

    const systemUrl = import.meta.env.VITE_APP_URL || window.location.origin;
    const message = [
      `Hola ${credentials.name}, te compartimos tus datos de acceso al Sistema de Gestión de Electrificación del Parque Industrial:`,
      '',
      `Usuario: ${credentials.username || 'No registrado'}`,
      `Clave temporal: ${credentials.value}`,
      `Enlace del sistema: ${systemUrl}`,
      '',
      'Por seguridad, conserva estos datos y no los compartas con otras personas.',
    ].join('\n');
    const whatsappUrl = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
    const whatsappWindow = window.open(whatsappUrl, '_blank');
    if (!whatsappWindow) {
      toast.error('No se pudo abrir WhatsApp. Revisa el bloqueo de ventanas emergentes.');
      return;
    }
    whatsappWindow.opener = null;
    toast.success('WhatsApp se abrió con el mensaje preparado. Confirma el envío allí.');
  }, []);

  const handleOpenNew = useCallback(() => {
    setEditId(null);
    setFormData(INITIAL_FORM);
    setErrors({});
    setIsModalOpen(true);
  }, []);

  const handleOpenEdit = useCallback((tenant, specificMedidor) => {
    setEditId(tenant.id);
    let parsedMedidores = [{ num_serie: '', tipo: 'Normal', direccion: tenant.direccion || '' }];
    try {
      if (tenant.medidores) {
        const parsed = JSON.parse(tenant.medidores);
        if (Array.isArray(parsed) && parsed.length > 0 && (parsed[0].num_serie || parsed[0].tipo === 'Sin Medidor')) {
          if (specificMedidor) {
            // Si editamos un medidor en específico, mostramos solo ese medidor
            const medidorToEdit = parsed.find(m => m.id === specificMedidor.id) || specificMedidor;
            parsedMedidores = [{
              ...medidorToEdit,
              medidor_id: medidorToEdit.id,
              direccion: medidorToEdit.direccion || tenant.direccion || ''
            }];
          } else {
            // Comportamiento normal para crear socio o si no hay specificMedidor
            parsedMedidores = parsed.map(m => ({
              ...m,
              medidor_id: m.id, // Guardar el id real en medidor_id para que react-hook-form no lo sobreescriba con su UUID
              direccion: m.direccion || tenant.direccion || '' // Fallback a la dirección antigua del tenant
            }));
          }
        }
      }
    } catch { /* medidores column may contain malformed JSON — silently skip */ }

    setFormData({
      nombre_razonsocial: tenant.nombre_razonsocial,
      username: tenant.username || '',
      documento_identidad: tenant.documento_identidad,
      actividad: tenant.actividad_rubro || 'General',
      correo: tenant.correo || '',
      telefono: tenant.telefono || '',
      clave_acceso: '',
      medidores: parsedMedidores
    });
    setErrors({});
    setIsModalOpen(true);
  }, []);

  const toggleUserStatus = useCallback((tenant, specificMedidor) => {
    // Si la fila tiene un medidor específico, usamos el estado del medidor; si no, el del usuario
    const isActivating = specificMedidor
      ? (specificMedidor.operativo === false || specificMedidor.operativo === 0 || specificMedidor.operativo === '0')
      : !tenant.es_activo;
    setConfirmModal({ show: true, user: tenant, specificMedidor, isActivating });
  }, []);

  const handleOpenMenu = useCallback((tenant, specificMedidor, e) => {
    const menuKey = `${tenant.id}-${specificMedidor ? specificMedidor.id : 'none'}`;
    openActionMenu(e, { tenant, specificMedidor }, menuKey);
  }, [openActionMenu]);

  const executeToggleUser = useCallback(async () => {
    const { user, specificMedidor, isActivating } = confirmModal;
    setIsSavingToggle(true);

    try {
      if (specificMedidor) {
        // Dar de baja o reactivar solo el medidor
        await api.put(`/medidores/${specificMedidor.id}`, { operativo: isActivating });
      } else {
        // Suspender/Reactivar todo el usuario
        const toggleData = {
          rol_id: user.rol_id,
          documento_identidad: user.documento_identidad,
          nombre_razonsocial: user.nombre_razonsocial,
          cargo_representante: user.cargo_representante,
          actividad_rubro: user.actividad_rubro,
          telefono: user.telefono,
          correo: user.correo,
          direccion: user.direccion,
          es_activo: isActivating
        };
        await api.put(`/usuarios/${user.id}`, toggleData);
      }

      toast.custom((t) => (
        <div className="bg-surface border-l-4 border-outline-variant shadow-lg rounded-r-lg p-4 flex items-start gap-3 w-[350px] animate-in slide-in-from-top-5" style={{ borderLeftColor: isActivating ? '#059669' : '#d97706' }}>
          <div className={`mt-0.5 w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${isActivating ? 'bg-[#059669]/10 text-[#059669]' : 'bg-amber-100 text-amber-700'}`}>
            <span className="material-symbols-outlined text-[18px]" translate="no">
              {isActivating ? 'bolt' : 'power_off'}
            </span>
          </div>
          <div className="flex-1">
            <h4 className="font-bold text-sm text-on-surface">
              {specificMedidor
                ? (isActivating ? 'Medidor Reactivado' : 'Medidor Dado de Baja')
                : (isActivating ? 'Socio Reactivado' : 'Socio Suspendido')}
            </h4>
            <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">
              {specificMedidor
                ? `El medidor ${specificMedidor.num_serie || 'Sin Serie'} ha sido ${isActivating ? 'reactivado' : 'dado de baja'} con éxito.`
                : `El socio ${user.nombre_razonsocial} ha sido ${isActivating ? 'reactivado' : 'suspendido'} con éxito.`}
            </p>
          </div>
          <button onClick={() => toast.dismiss(t)} className="text-on-surface-variant hover:text-on-surface transition-colors">
            <span className="material-symbols-outlined text-[16px]" translate="no">close</span>
          </button>
        </div>
      ), { duration: 5000, position: 'top-center' });
      refetchAll();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setIsSavingToggle(false);
      setConfirmModal({ show: false, user: null, specificMedidor: null, isActivating: false });
    }
  }, [confirmModal, refetchAll]);

  const flattenedTenants = useMemo(() => {
    const flattened = [];
    tenants.forEach(tenant => {
      const medidores = tenant.parsedMedidores || [];
      if (medidores.length === 0) {
        flattened.push({ ...tenant, specificMedidor: null });
      } else {
        medidores.forEach((m, index) => {
          flattened.push({ ...tenant, specificMedidor: m, medidorIndex: index });
        });
      }
    });
    return flattened;
  }, [tenants]);

  const filteredTenants = useMemo(() => {
    let result = flattenedTenants;

    // Filtro Estado
    if (filterEstado === 'Cortados') {
      result = result.filter(t => isMeterCut(t.specificMedidor));
    } else if (filterEstado !== 'Todos') {
      const wantActivo = filterEstado === 'Activos';
      result = result.filter(t => {
        const isOperativo = t.specificMedidor
          ? isMeterOperative(t.specificMedidor)
          : Boolean(t.es_activo);
        return isOperativo === wantActivo && (!wantActivo || !isMeterCut(t.specificMedidor));
      });
    }

    // Filtro Rubro
    if (filterRubro !== 'Todos') {
      result = result.filter(t => (t.actividad_rubro || '').toLowerCase() === filterRubro.toLowerCase());
    }

    // Búsqueda en tiempo real local en la tabla
    const term = searchQuery.trim().toLowerCase();
    if (!term) return result;

    return result.filter(t => {
      const socio = (t.nombre_razonsocial || '').toLowerCase();
      const username = (t.username || '').toLowerCase();
      const doc = (t.documento_identidad || '').toLowerCase();
      const direccion = (t.specificMedidor?.direccion || t.direccion || '').toLowerCase();
      const medidor = (t.specificMedidor?.num_serie || '').toLowerCase();
      const tipoMedidor = (t.specificMedidor?.tipo || '').toLowerCase();
      const telefono = (t.telefono || '').toLowerCase();
      const rubro = (t.actividad_rubro || '').toLowerCase();

      return socio.includes(term) ||
             username.includes(term) ||
             doc.includes(term) ||
             direccion.includes(term) ||
             medidor.includes(term) ||
             tipoMedidor.includes(term) ||
             telefono.includes(term) ||
             rubro.includes(term);
    });
  }, [flattenedTenants, searchQuery, filterEstado, filterRubro]);

  const onExportExcel = useCallback(() => exportToExcel(filteredTenants), [filteredTenants]);
  const onExportPDF = useCallback(async () => {
    setIsGeneratingPdf(true);
    const url = await generatePDFPreview(filteredTenants);
    if (url) setPdfBlobUrl(url);
    setIsGeneratingPdf(false);
  }, [filteredTenants]);

  return (
    <>
      <LoadingCurtain
        isOpen={isLoading && tenants.length === 0}
        title="Cargando el directorio"
        subtitle="Consultando socios, medidores y estados de suministro."
      />
      <main className="p-4 md:p-6 space-y-4 max-w-[1600px] mx-auto w-full flex-grow">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
        <div>
          <h2 className="text-2xl text-on-surface font-bold leading-tight">Directorio de Socios</h2>
          <p className="text-sm text-on-surface-variant">Gestión de socios, conexiones eléctricas y estado de suministro.</p>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">

          <button
            onClick={handleOpenNew}
            className="group px-4 py-2 bg-primary text-on-primary font-bold rounded-xl shadow-sm hover:shadow-md hover:opacity-90 transition-all flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[20px] group-hover:-translate-y-0.5 transition-transform" translate="no">add_circle</span>
            Nuevo Socio
          </button>
        </div>
      </div>

      <TenantKPICards globalStats={globalStats} />

      <TenantDirectory
        tenants={filteredTenants}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        showFilters={showFilters}
        onToggleFilters={() => setShowFilters((current) => !current)}
        filterEstado={filterEstado}
        onEstadoChange={setFilterEstado}
        filterRubro={filterRubro}
        onRubroChange={setFilterRubro}
        onClearFilters={() => { setFilterEstado('Todos'); setFilterRubro('Todos'); }}
        onExportExcel={onExportExcel}
        onExportPDF={onExportPDF}
        isGeneratingPdf={isGeneratingPdf}
        onOpenDrawer={setDrawerTenant}
        onOpenMenu={handleOpenMenu}
        actionMenuKey={actionMenu?.key}
        isFetching={isFetchingTenants}
        totalRecords={pagination.total || 0}
      />

      {/* --- Modals and Drawers --- */}

      {isModalOpen && (
        <TenantFormModal
          initialData={formData}
          onSubmit={handleRegister}
          isSubmitting={isSubmitting}
          editId={editId}
          onClose={() => {
            setIsModalOpen(false);
            setFormData(INITIAL_FORM);
            setEditId(null);
          }}
        />
      )}

      {isImportModalOpen && (
        <Suspense fallback={null}>
          <TenantImportModal
            onClose={() => setIsImportModalOpen(false)}
            onImportSuccess={() => {
              refetchAll();
            }}
          />
        </Suspense>
      )}

      {confirmModal.show && (
        <ConfirmActionModal
          title={
            confirmModal.specificMedidor
              ? (confirmModal.isActivating ? 'Reactivar Medidor' : 'Dar de Baja Medidor')
              : (confirmModal.isActivating ? 'Reactivar Socio' : 'Suspender Socio')
          }
          message={
            confirmModal.specificMedidor
              ? `¿Estás seguro de que deseas ${confirmModal.isActivating ? 'reactivar' : 'dar de baja'} el medidor ${confirmModal.specificMedidor?.num_serie || 'Sin Serie'} de ${confirmModal.user?.nombre_razonsocial}?`
              : `¿Estás seguro de que deseas ${confirmModal.isActivating ? 'reactivar' : 'suspender'} a ${confirmModal.user?.nombre_razonsocial}?`
          }
          warningText={
            !confirmModal.isActivating
              ? (confirmModal.specificMedidor
                  ? 'Mientras esté dado de baja, no aparecerá en la toma de lecturas ni se le emitirá facturación mensual.'
                  : 'El socio aparecerá como "Suspendido" en todo el sistema.')
              : undefined
          }
          confirmText={
            confirmModal.specificMedidor
              ? (confirmModal.isActivating ? 'Sí, reactivar medidor' : 'Sí, dar de baja')
              : (confirmModal.isActivating ? 'Sí, reactivar' : 'Sí, suspender')
          }
          isDestructive={!confirmModal.isActivating}
          isLoading={isSavingToggle}
          icon={confirmModal.isActivating ? 'bolt' : 'power_off'}
          onConfirm={executeToggleUser}
          onClose={() => setConfirmModal({ show: false, user: null, specificMedidor: null, isActivating: false })}
        />
      )}

      {resetPasswordModal.show && (
        <ConfirmActionModal
          title="Restablecer Contraseña"
          message={`¿Estás seguro de que deseas restablecer la contraseña de ${resetPasswordModal.tenant?.nombre_razonsocial}?`}
          warningText="Se generará una clave temporal aleatoria que se mostrará una sola vez. Compártela de forma segura con el socio."
          confirmText="Sí, restablecer clave"
          isDestructive={true}
          isLoading={isResettingPassword}
          icon="key"
          onConfirm={executeResetPassword}
          onClose={() => setResetPasswordModal({ show: false, tenant: null })}
        />
      )}

      {temporaryPassword && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="temporary-password-title">
          <div className="w-full max-w-md rounded-2xl bg-surface p-6 shadow-xl">
            <h2 id="temporary-password-title" className="text-xl font-semibold text-on-surface">Clave temporal de {temporaryPassword.name}</h2>
            <p className="mt-2 text-sm text-on-surface-variant">Copia esta clave ahora. Se muestra una sola vez y debe entregarse al socio de forma segura.</p>
            <div className="mt-4 rounded-lg bg-surface-container-low p-3 text-sm">
              <p><span className="font-semibold">Usuario:</span> {temporaryPassword.username || 'No registrado'}</p>
              <p className="mt-1"><span className="font-semibold">Teléfono:</span> {temporaryPassword.phone || 'No registrado'}</p>
            </div>
            <input aria-label="Clave temporal" readOnly value={temporaryPassword.value} className="mt-4 w-full rounded-lg border border-outline px-3 py-2 font-mono text-on-surface" onFocus={(event) => event.target.select()} />
            <div className="mt-5 flex flex-wrap justify-end gap-3">
              <button type="button" onClick={async () => {
                try {
                  await navigator.clipboard.writeText(temporaryPassword.value);
                  toast.success('Clave copiada');
                } catch {
                  toast.error('No se pudo copiar. Selecciona la clave manualmente.');
                }
              }} className="rounded-lg border border-outline px-4 py-2 text-on-surface">Copiar</button>
              <button
                type="button"
                onClick={() => handleSendCredentialsWhatsApp(temporaryPassword)}
                disabled={!temporaryPassword.phone}
                className="inline-flex items-center gap-2 rounded-lg bg-[#25D366] px-4 py-2 font-semibold text-white hover:bg-[#1fb85a] disabled:cursor-not-allowed disabled:opacity-50"
                title={temporaryPassword.phone ? `Preparar mensaje para ${temporaryPassword.phone}` : 'No hay teléfono registrado para este socio'}
              >
                <span className="material-symbols-outlined text-[18px]" translate="no">chat</span>
                Enviar al WhatsApp
              </button>
              <button type="button" onClick={() => setTemporaryPassword(null)} className="rounded-lg bg-primary px-4 py-2 text-on-primary">Cerrar</button>
            </div>
          </div>
        </div>
      )}

      {pdfBlobUrl && (
        <PdfPreviewModal
          pdfBlobUrl={pdfBlobUrl}
          onClose={() => setPdfBlobUrl(null)}
        />
      )}

      {drawerTenant && (
        <TenantDetailDrawer
          drawerTenant={drawerTenant}
          setDrawerTenant={setDrawerTenant}
          handleOpenEdit={handleOpenEdit}
          onTransferSuccess={refetchAll}
        />
      )}

      <TenantActionMenu
        menu={actionMenu}
        onClose={() => setActionMenu(null)}
        onView={setDrawerTenant}
        onWhatsApp={handleWhatsApp}
        onResetPassword={handleResetPassword}
        onEdit={handleOpenEdit}
        onToggleStatus={toggleUserStatus}
      />
      </main>
    </>
  );
};

export default TenantsAndSectors;
