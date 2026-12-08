export const FISCAL_ROLE_ID = 4;

export const isFiscalUser = (user) => Number(user?.rol_id) === FISCAL_ROLE_ID || user?.nombre_rol === 'Fiscal';
