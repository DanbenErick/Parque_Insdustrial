export const invalidateReceiptDateQueries = (queryClient) => Promise.all(
  ['recibos', 'recibos-stats', 'reportes-recibos', 'pagos-recibos', 'dashboard-detalle-periodo']
    .map((key) => queryClient.invalidateQueries({ queryKey: [key] })),
);
