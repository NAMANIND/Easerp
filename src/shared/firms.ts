/** One client (a customer of ours) can run at most this many firms, each with completely separate books. */
export const MAX_FIRMS = 3;

/** How many firms a client may have: its own setting, never above the platform cap. */
export const firmLimit = (maxFirms: number) => Math.max(1, Math.min(maxFirms, MAX_FIRMS));
