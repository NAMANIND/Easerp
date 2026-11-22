/** Shapes returned by /api/v1/firms. A client runs up to 3 firms; the first is the Primary firm. */
export interface FirmRow {
  id: string; name: string; slug: string; isPrimary: boolean; status: "ACTIVE" | "SUSPENDED" | "ARCHIVED";
  gstin: string | null; people: number; myRole: string | null; current: boolean;
}
export interface FirmsResponse {
  client: { id: string; name: string };
  /** True for the Owner of the primary firm. */
  canManage: boolean;
  cap: { max: number; used: number; canAdd: boolean };
  firms: FirmRow[];
}
export interface FirmTeamMember { id: string; status: "INVITED" | "ACTIVE" | "DISABLED"; user: { id: string; name: string; email: string | null; phone: string | null }; role: { id: string; name: string } }
export interface FirmTeam {
  firm: { id: string; name: string; isPrimary: boolean };
  members: FirmTeamMember[];
  pendingInvites: { id: string; email: string | null; phone: string | null; expiresAt: string; role: { name: string } }[];
  roles: { id: string; name: string; isSystem: boolean }[];
}
export interface ClientPerson {
  user: { id: string; name: string; email: string | null; phone: string | null };
  firms: { id: string; name: string; role: string }[];
}
export interface InviteResult { token: string; url: string; expiresInDays: number }
