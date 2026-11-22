/** WhatsApp wants digits with the country code. Indian 10-digit numbers get 91 in front. */
export function toWhatsAppNumber(phone: string | null | undefined, defaultCountry = "91"): string | null {
  if (!phone) return null;
  const d = phone.replace(/\D/g, "");
  if (d.length < 8) return null;
  if (d.length === 10) return defaultCountry + d;
  if (d.length === 11 && d.startsWith("0")) return defaultCountry + d.slice(1);
  return d;
}

export const whatsappUrl = (text: string, phone?: string | null) => {
  const n = toWhatsAppNumber(phone);
  return `https://wa.me/${n ?? ""}?text=${encodeURIComponent(text)}`;
};

export const mailtoUrl = (subject: string, body: string, to = "") => `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
