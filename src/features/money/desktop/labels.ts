import { fundTypeLabel, type Fund } from "../types";

/** Display name of a fund: its name, else who paid, else its type. */
export const fundTitle = (f: Fund) => f.name ?? f.txn.counterpartyName ?? fundTypeLabel(f.type);
