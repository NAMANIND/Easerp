import { useEffect, useState } from "react";

/** A value that follows `value` only after it has stopped changing for `ms` (typing in a search box). */
export function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}
