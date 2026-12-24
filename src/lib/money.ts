/** 1379 → "1,379.00" (con coma en los miles, como se escribe en Perú). Para mostrar: lo que se copia o se guarda va sin coma. */
export const amountText = (n: number) => n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
