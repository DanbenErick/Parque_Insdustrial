export const isMeterCut = (meter) => meter?.estado_conexion === 'CORTADO';

export const isMeterOperative = (meter) => ![false, 0, '0'].includes(meter.operativo);
