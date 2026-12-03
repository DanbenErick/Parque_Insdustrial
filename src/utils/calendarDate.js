export const formatCalendarDate = (value, emptyLabel = '-') => {
  if (!value) return emptyLabel;
  const [year, month, day] = value.slice(0, 10).split('-');
  return `${day}/${month}/${year}`;
};
