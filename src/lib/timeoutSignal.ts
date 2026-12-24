/** Corta la petición a los `ms`. Es AbortSignal.timeout, que Safari no trae hasta iOS 16: ahí la petición fallaría siempre. */
export function timeoutSignal(ms: number): AbortSignal {
  const cut = new AbortController();
  setTimeout(() => cut.abort(), ms);
  return cut.signal;
}
