/** One person is one login across every business: email and phone are compared in a single, tidy form. */
export const normEmail = (e: string | null | undefined) => (e?.trim().toLowerCase() || null);
/** Phone numbers are kept as digits with an optional leading +, so "98765 43210" and "9876543210" are the same person. */
export const normPhone = (p: string | null | undefined) => {
  const t = p?.trim();
  if (!t) return null;
  const digits = t.replace(/\D/g, "");
  return digits ? (t.startsWith("+") ? `+${digits}` : digits) : null;
};
