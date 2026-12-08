const UserManagementHeader = ({ activeTab, onAdd, onAddFiscal, onTabChange }) => (
  <>
    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
      <div><h1 className="text-2xl text-on-surface font-bold leading-tight">Modulo de Usuarios</h1><p className="text-sm text-on-surface-variant">Control de usuarios.</p></div>
      {activeTab === 'usuarios' && (
        <div className="flex flex-wrap gap-2">
          {onAddFiscal && (
            <button type="button" onClick={onAddFiscal} className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-primary px-3 py-1.5 text-xs font-bold text-primary hover:bg-primary/10">
              <span aria-hidden="true" className="material-symbols-outlined text-[16px]" translate="no">fact_check</span>
              Añadir fiscal
            </button>
          )}
          <button type="button" onClick={onAdd} className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-bold text-on-primary shadow-sm hover:opacity-90">
            <span aria-hidden="true" className="material-symbols-outlined text-[16px]" translate="no">person_add</span>
            Añadir usuario
          </button>
        </div>
      )}
    </div>
    <div className="flex border-b border-outline-variant mb-4" role="tablist" aria-label="Gestión de usuarios">
      {[['usuarios', 'Usuarios y Permisos'], ['actividad', 'Auditoría de Actividad'], ['sesiones', 'Inicios de Sesión']].map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={activeTab === id} onClick={() => onTabChange(id)} className={`px-6 py-2.5 text-[11px] font-bold uppercase tracking-wider transition-colors relative ${activeTab === id ? 'text-primary' : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-variant/30'}`}>{label}{activeTab === id && <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary rounded-t-full" />}</button>)}
    </div>
  </>
);

export default UserManagementHeader;
