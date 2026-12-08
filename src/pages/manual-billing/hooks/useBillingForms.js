import { useState, useCallback } from 'react';
import api from '../../../api/axiosConfig';
import { toast } from 'sonner';
import { parseSafe } from '../utils';

export const useBillingForms = (dataHook, user) => {
  const {
    medidores,
    setMedidores,
    activePeriodo,
    lecturasPeriodoActivoMap,
    omisionesMap,
    setLecturas,
    updateReadings,
    setOmisiones,
    setStats
  } = dataHook;

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMember, setSelectedMember] = useState(null);
  const [isSearching] = useState(false);

  // Forms state
  const [currentReading, setCurrentReading] = useState('');
  const [currentReadingPunta, setCurrentReadingPunta] = useState('');
  const [factorPotencia, setFactorPotencia] = useState('');
  const [maxDemandaFueraPunta, setMaxDemandaFueraPunta] = useState('');
  const [maxDemandaPunta, setMaxDemandaPunta] = useState('');
  const [precioReactiva, setPrecioReactiva] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isSkipping, setIsSkipping] = useState(false);

  // Cambio de Medidor State
  const [isCambioMedidor, setIsCambioMedidor] = useState(false);
  const [lecturaFinalAntiguo, setLecturaFinalAntiguo] = useState('');
  const [lecturaInicialNuevo, setLecturaInicialNuevo] = useState('0');

  // Cambio de Medidor (Punta) State
  const [lecturaFinalAntiguoPunta, setLecturaFinalAntiguoPunta] = useState('');
  const [lecturaInicialNuevoPunta, setLecturaInicialNuevoPunta] = useState('0');

  // UI state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalSearchTerm, setModalSearchTerm] = useState('');
  const [isPeriodModalOpen, setIsPeriodModalOpen] = useState(false);

  // Edit Modal State
  const [editModalData, setEditModalData] = useState(null);
  const [editReadingVal, setEditReadingVal] = useState('');
  const [editReadingValPunta, setEditReadingValPunta] = useState('');
  const [editFactorPotencia, setEditFactorPotencia] = useState('');
  const [editMaxDemandaFueraPunta, setEditMaxDemandaFueraPunta] = useState('');
  const [editMaxDemandaPunta, setEditMaxDemandaPunta] = useState('');
  const [editPrecioReactiva, setEditPrecioReactiva] = useState('');
  const [editJustificacion, setEditJustificacion] = useState('Error de digitación');
  const [editIsCambioMedidor, setEditIsCambioMedidor] = useState(false);

  // Edit Cambio de Medidor
  const [editLecturaFinalAntiguo, setEditLecturaFinalAntiguo] = useState('');
  const [editLecturaInicialNuevo, setEditLecturaInicialNuevo] = useState('');
  const [editLecturaFinalAntiguoPunta, setEditLecturaFinalAntiguoPunta] = useState('');
  const [editLecturaInicialNuevoPunta, setEditLecturaInicialNuevoPunta] = useState('');

  // Búsqueda manejada ahora localmente por MedidoresTable

  const lecturaExistente = selectedMember ? lecturasPeriodoActivoMap.get(selectedMember.num_serie) || null : null;

  const handleSearchChange = useCallback((e) => {
    setSearchTerm(e.target.value);
  }, []);

  const handleSelectMember = useCallback((member) => {
    setSelectedMember(member);
    setCurrentReading('');
    setCurrentReadingPunta('');
    setFactorPotencia('');
    setPrecioReactiva(activePeriodo?.precio_energia_reactiva || '');
    setMaxDemandaFueraPunta('');
    setMaxDemandaPunta('');
    setIsCambioMedidor(false);
    setLecturaFinalAntiguo('');
    setLecturaInicialNuevo('0');
    setLecturaFinalAntiguoPunta('');
    setLecturaInicialNuevoPunta('0');
  }, [activePeriodo]);

  const closeForm = useCallback(() => {
    setSelectedMember(null);
    setCurrentReading('');
    setCurrentReadingPunta('');
    setFactorPotencia('');
    setPrecioReactiva('');
    setMaxDemandaFueraPunta('');
    setMaxDemandaPunta('');
    setIsCambioMedidor(false);
    setLecturaFinalAntiguo('');
    setLecturaInicialNuevo('0');
    setLecturaFinalAntiguoPunta('');
    setLecturaInicialNuevoPunta('0');
  }, []);

  const getNextPending = useCallback((currentId) => {
    const query = searchTerm.trim().toLowerCase();
    const matchesSearch = (meter) => !query || [
      meter.num_serie,
      meter.propietario,
      meter.documento_identidad,
      meter.socio_direccion,
      meter.direccion,
      meter.tipo
    ].some(value => String(value || '').toLowerCase().includes(query));
    const pendingQueue = medidores
      .filter(meter => meter.operativo !== false && meter.operativo !== 0 && meter.operativo !== '0')
      .filter(meter => meter.id === currentId || (
        !lecturasPeriodoActivoMap.has(meter.num_serie) && !omisionesMap.has(Number(meter.id))
      ))
      .filter(meter => meter.id === currentId || matchesSearch(meter))
      .sort((a, b) => (a.propietario || '').localeCompare(b.propietario || '', 'es'));
    const currentIndex = pendingQueue.findIndex(meter => meter.id === currentId);
    if (pendingQueue.length <= 1) return null;
    const next = pendingQueue[(currentIndex >= 0 ? currentIndex + 1 : 0) % pendingQueue.length];
    return next?.id === currentId ? null : next;
  }, [searchTerm, medidores, lecturasPeriodoActivoMap, omisionesMap]);

  const handleEditFromTable = useCallback((record) => {
    if (Number(record.es_lectura_corte)) {
      toast.error('La lectura de corte se conserva en el historial.');
      return;
    }
    setEditModalData(record);
    setEditIsCambioMedidor(Number(record.es_cambio_medidor) === 1);
    setEditReadingVal(record.lectura_actual);
    setEditReadingValPunta(record.lectura_actual_punta || '');
    setEditFactorPotencia(record.factor_potencia || '');
    setEditMaxDemandaFueraPunta(record.max_demanda_fuera_punta || '');
    setEditMaxDemandaPunta(record.max_demanda_punta || '');
    setEditPrecioReactiva(record.precio_factor_potencia || '');
    setEditJustificacion('Error de digitación');

    // Set meter change values if they exist
    setEditLecturaFinalAntiguo(record.lectura_final_viejo ?? '');
    setEditLecturaInicialNuevo(record.lectura_inicial_nuevo ?? '0');
    setEditLecturaFinalAntiguoPunta(record.lectura_final_viejo_punta ?? '');
    setEditLecturaInicialNuevoPunta(record.lectura_inicial_nuevo_punta ?? '0');

    setIsModalOpen(false);
  }, []);

  const resetForm = useCallback(() => {
    closeForm();
    setSearchTerm('');
  }, [closeForm]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!currentReading || !selectedMember || !activePeriodo) return;

    const isTR = selectedMember.tipo === 'Hora Punta' || selectedMember.tipo === 'Tiempo Real';

    const calcConsumoNormal = isCambioMedidor
      ? Math.max(0, parseSafe(lecturaFinalAntiguo) - parseSafe(selectedMember.ultima_lectura)) + Math.max(0, parseSafe(currentReading) - parseSafe(lecturaInicialNuevo))
      : Math.max(0, parseSafe(currentReading) - parseSafe(selectedMember.ultima_lectura));

    const calcConsumoPunta = isTR
      ? (isCambioMedidor
          ? Math.max(0, parseSafe(lecturaFinalAntiguoPunta) - parseSafe(selectedMember.ultima_lectura_punta)) + Math.max(0, parseSafe(currentReadingPunta) - parseSafe(lecturaInicialNuevoPunta))
          : Math.max(0, parseSafe(currentReadingPunta) - parseSafe(selectedMember.ultima_lectura_punta)))
      : 0;

    if (isCambioMedidor) {
      if (!lecturaFinalAntiguo || !lecturaInicialNuevo) {
        toast.error('Complete los datos del medidor antiguo y nuevo (Fuera Punta)');
        return;
      }
      if (isTR && (!lecturaFinalAntiguoPunta || !lecturaInicialNuevoPunta)) {
        toast.error('Complete los datos del medidor antiguo y nuevo (Punta)');
        return;
      }
    }

    setIsSaving(true);
    try {
      const payload = {
        medidor_id: selectedMember.id,
        periodo_id: activePeriodo.id,
        lectura_anterior: parseSafe(selectedMember.ultima_lectura),
        lectura_actual: parseSafe(currentReading),
        consumo_calculado: calcConsumoNormal,
        lectura_anterior_punta: parseSafe(selectedMember.ultima_lectura_punta),
        lectura_actual_punta: currentReadingPunta ? parseSafe(currentReadingPunta) : 0,
        consumo_calculado_punta: calcConsumoPunta,
        factor_potencia: factorPotencia ? parseSafe(factorPotencia) : 0,
        max_demanda_fuera_punta: maxDemandaFueraPunta ? parseSafe(maxDemandaFueraPunta) : 0,
        max_demanda_punta: maxDemandaPunta ? parseSafe(maxDemandaPunta) : 0,
        precio_factor_potencia: precioReactiva ? parseSafe(precioReactiva) : 0,
        estado: 'Validado',
        // Campos de cambio de medidor
        es_cambio_medidor: isCambioMedidor,
        ...(isCambioMedidor && {
          lectura_final_viejo: parseSafe(lecturaFinalAntiguo),
          lectura_inicial_nuevo: parseSafe(lecturaInicialNuevo),
          ...(isTR && {
            lectura_final_viejo_punta: parseSafe(lecturaFinalAntiguoPunta),
            lectura_inicial_nuevo_punta: parseSafe(lecturaInicialNuevoPunta)
          })
        })
      };

      const response = await api.post('/lecturas', payload);

      const consumo_calculado = parseSafe(currentReading) - parseSafe(selectedMember.ultima_lectura);
      const consumo_calculado_punta = currentReadingPunta ? parseSafe(currentReadingPunta) - parseSafe(selectedMember.ultima_lectura_punta || 0) : 0;

      const newLectura = {
        id: response.data.id,
        propietario: selectedMember.propietario,
        num_serie: selectedMember.num_serie,
        tipo: selectedMember.tipo,
        lectura_anterior: parseSafe(selectedMember.ultima_lectura),
        lectura_actual: parseSafe(currentReading),
        consumo_calculado,
        lectura_anterior_punta: parseSafe(selectedMember.ultima_lectura_punta || 0),
        lectura_actual_punta: currentReadingPunta ? parseSafe(currentReadingPunta) : 0,
        consumo_calculado_punta,
        factor_potencia: factorPotencia ? parseSafe(factorPotencia) : 0,
        max_demanda_fuera_punta: maxDemandaFueraPunta ? parseSafe(maxDemandaFueraPunta) : 0,
        max_demanda_punta: maxDemandaPunta ? parseSafe(maxDemandaPunta) : 0,
        periodo: activePeriodo.mes_anio,
        tarifa_kwh: activePeriodo.tarifa_kwh,
        tarifa_kwh_punta: activePeriodo.tarifa_kwh_punta,
        factor_multiplicador: activePeriodo.factor_multiplicador,
        precio_factor_potencia: precioReactiva ? parseSafe(precioReactiva) : 0,
        fecha_registro: new Date().toISOString(),
        operario: user?.nombre_razonsocial || 'Tú',
        es_cambio_medidor: isCambioMedidor
      };

      setLecturas(prev => [newLectura, ...prev]);

      // Actualizar contador en vivo
      setStats(prev => ({
        ...prev,
        total_registrados: (prev?.total_registrados || 0) + 1
      }));

      toast.success('Lectura guardada con éxito');

      setMedidores(prev => prev.map(m => m.id === selectedMember.id ? {
        ...m,
        ultima_lectura: currentReading,
        ...(currentReadingPunta ? { ultima_lectura_punta: currentReadingPunta } : {}),
        ...(maxDemandaFueraPunta ? { ultima_demanda_maxima_fuera_punta: maxDemandaFueraPunta } : {}),
        ...(maxDemandaPunta ? { ultima_demanda_maxima_punta: maxDemandaPunta } : {})
      } : m));

      const nextMember = getNextPending(selectedMember.id);

      if (nextMember && nextMember.id !== selectedMember.id) {
        handleSelectMember(nextMember);
      } else {
        closeForm();
      }
    } catch (error) {
      toast.error(error.response?.data?.error || 'Error al guardar la lectura');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSkip = async ({ motivo, detalle }) => {
    if (!selectedMember || !activePeriodo || !motivo) return;
    setIsSkipping(true);
    try {
      const response = await api.post('/lecturas/omisiones', {
        medidor_id: selectedMember.id,
        periodo_id: activePeriodo.id,
        motivo,
        detalle
      });
      const omission = {
        id: response.data.id,
        medidor_id: selectedMember.id,
        periodo_id: activePeriodo.id,
        motivo,
        detalle,
        num_serie: selectedMember.num_serie,
        propietario: selectedMember.propietario,
        operario: user?.nombre_razonsocial || 'Tú',
        created_at: new Date().toISOString()
      };
      setOmisiones(previous => [omission, ...previous.filter(item => Number(item.medidor_id) !== Number(selectedMember.id))]);
      toast.success('Medidor omitido temporalmente');

      const nextMember = getNextPending(selectedMember.id);
      if (nextMember) handleSelectMember(nextMember);
      else closeForm();
    } catch (error) {
      toast.error(error.response?.data?.error || 'No se pudo omitir el medidor');
      throw error;
    } finally {
      setIsSkipping(false);
    }
  };

  const handleResumeOmission = async (omission) => {
    try {
      await api.delete(`/lecturas/omisiones/${omission.id}`);
      setOmisiones(previous => previous.filter(item => item.id !== omission.id));
      toast.success('Medidor devuelto a pendientes');
    } catch (error) {
      toast.error(error.response?.data?.error || 'No se pudo reactivar el medidor');
    }
  };

  const handleUpdateLectura = async (e) => {
    e.preventDefault();
    if (!editReadingVal || !editModalData || !editJustificacion) return;
    const energiaReactivaInductiva = new FormData(e.currentTarget).get('energia_reactiva_inductiva');

    setIsSaving(true);
    try {
      const isCambio = editIsCambioMedidor;
      const tipoMedidor = editModalData.medidor_tipo || editModalData.tipo || medidores.find((meter) => meter.num_serie === editModalData.num_serie)?.tipo;
      const isTR = tipoMedidor === 'Hora Punta' || tipoMedidor === 'Tiempo Real';

      const calcConsumoNormal = isCambio
        ? Math.max(0, parseSafe(editLecturaFinalAntiguo) - parseSafe(editModalData.lectura_anterior)) + Math.max(0, parseSafe(editReadingVal) - parseSafe(editLecturaInicialNuevo))
        : Math.max(0, parseSafe(editReadingVal) - parseSafe(editModalData.lectura_anterior));



      const payload = {
        // Nota: lectura_anterior es calculada por el backend desde la BD real (no se envía)
        lectura_actual: parseSafe(editReadingVal),
        lectura_actual_punta: editReadingValPunta ? parseSafe(editReadingValPunta) : 0,
        factor_potencia: editFactorPotencia ? parseSafe(editFactorPotencia) : 0,
        ...(energiaReactivaInductiva !== null && {
          energia_reactiva_inductiva: energiaReactivaInductiva === '' ? null : Number(energiaReactivaInductiva),
        }),
        max_demanda_fuera_punta: editMaxDemandaFueraPunta ? parseSafe(editMaxDemandaFueraPunta) : 0,
        max_demanda_punta: editMaxDemandaPunta ? parseSafe(editMaxDemandaPunta) : 0,
        precio_factor_potencia: editPrecioReactiva ? parseSafe(editPrecioReactiva) : 0,
        justificacion: editJustificacion,
        estado: 'Validado',
        es_cambio_medidor: isCambio ? 1 : 0,
        lectura_final_viejo: isCambio ? parseSafe(editLecturaFinalAntiguo) : null,
        lectura_inicial_nuevo: isCambio ? parseSafe(editLecturaInicialNuevo) : null,
        lectura_final_viejo_punta: isCambio && isTR ? parseSafe(editLecturaFinalAntiguoPunta) : null,
        lectura_inicial_nuevo_punta: isCambio && isTR ? parseSafe(editLecturaInicialNuevoPunta) : null,
        ...(isCambio && {
          lectura_anterior: parseSafe(editModalData.lectura_anterior),
        })
      };

      const res = await api.put(`/lecturas/${editModalData.id}`, payload);
      // El backend devuelve el lectura_anterior real y el consumo_calculado correcto
      const real_lectura_anterior = res.data?.lectura_anterior ?? editModalData.lectura_anterior;
      const real_consumo = res.data?.consumo_calculado ?? calcConsumoNormal;

      let consumo_calculado_punta = 0;
      if (isTR) {
        if (isCambio) {
          let cvp = parseSafe(editLecturaFinalAntiguoPunta) - parseSafe(editModalData.lectura_anterior_punta);
          if (cvp < 0) cvp = 0;
          let cnp = parseSafe(editReadingValPunta) - parseSafe(editLecturaInicialNuevoPunta);
          if (cnp < 0) cnp = 0;
          consumo_calculado_punta = cvp + cnp;
        } else {
          consumo_calculado_punta = parseSafe(editReadingValPunta) - parseSafe(editModalData.lectura_anterior_punta);
          if (consumo_calculado_punta < 0) consumo_calculado_punta = 0;
        }
      }

      updateReadings(l => {
        if (l.id === editModalData.id) {
          return {
            ...l,
            ...payload,
            // Usar valores reales devueltos por el backend
            lectura_anterior: real_lectura_anterior,
            lectura_actual: parseSafe(editReadingVal),
            consumo_calculado: real_consumo,
            consumo_calculado_punta,
            fecha_registro: new Date().toISOString(),
            // Optimistically set the original values if they weren't set already
            lectura_actual_original: l.lectura_actual_original !== undefined && l.lectura_actual_original !== null ? l.lectura_actual_original : l.lectura_actual,
            lectura_actual_punta_original: l.lectura_actual_punta_original !== undefined && l.lectura_actual_punta_original !== null ? l.lectura_actual_punta_original : l.lectura_actual_punta,
            factor_potencia_original: l.factor_potencia_original !== undefined && l.factor_potencia_original !== null ? l.factor_potencia_original : l.factor_potencia,
          };
        }
        return l;
      });

      setMedidores(prev => prev.map(m => m.num_serie === editModalData.num_serie ? {
        ...m,
        ultima_lectura: editReadingVal,
        ...(editReadingValPunta ? { ultima_lectura_punta: editReadingValPunta } : {})
      } : m));

      setEditModalData(null);
      toast.success('Lectura modificada y justificada con éxito');
    } catch (error) {
      toast.error(error.response?.data?.error || 'Error al actualizar la lectura');
    } finally {
      setIsSaving(false);
    }
  };

  return {
    searchTerm, handleSearchChange, setSearchTerm,
    selectedMember, handleSelectMember, setSelectedMember, resetForm, closeForm,
    currentReading, setCurrentReading,
    currentReadingPunta, setCurrentReadingPunta,
    factorPotencia, setFactorPotencia,
    maxDemandaFueraPunta, setMaxDemandaFueraPunta,
    maxDemandaPunta, setMaxDemandaPunta,
    precioReactiva, setPrecioReactiva,
    isCambioMedidor, setIsCambioMedidor,
    lecturaFinalAntiguo, setLecturaFinalAntiguo,
    lecturaInicialNuevo, setLecturaInicialNuevo,
    lecturaFinalAntiguoPunta, setLecturaFinalAntiguoPunta,
    lecturaInicialNuevoPunta, setLecturaInicialNuevoPunta,
    isSaving, handleSave, lecturaExistente,
    isSkipping, handleSkip, handleResumeOmission,
    isModalOpen, setIsModalOpen,
    modalSearchTerm, setModalSearchTerm,
    isPeriodModalOpen, setIsPeriodModalOpen,
    editModalData, setEditModalData, handleEditFromTable, handleUpdateLectura,
    editReadingVal, setEditReadingVal,
    editReadingValPunta, setEditReadingValPunta,
    editFactorPotencia, setEditFactorPotencia,
    editMaxDemandaFueraPunta, setEditMaxDemandaFueraPunta,
    editMaxDemandaPunta, setEditMaxDemandaPunta,
    editPrecioReactiva, setEditPrecioReactiva,
    editJustificacion, setEditJustificacion,
    editIsCambioMedidor, setEditIsCambioMedidor,
    editLecturaFinalAntiguo, setEditLecturaFinalAntiguo,
    editLecturaInicialNuevo, setEditLecturaInicialNuevo,
    editLecturaFinalAntiguoPunta, setEditLecturaFinalAntiguoPunta,
    editLecturaInicialNuevoPunta, setEditLecturaInicialNuevoPunta,
    isSearching
  };
};
