export type AttendanceChoice = 'Sí, ahí estaré' | 'No podré asistir';

export interface RsvpFormData {
  guestName: string;
  attendance: AttendanceChoice | '';
  allergies?: string;
  note?: string;
}

export interface RsvpValidationResult {
  valid: boolean;
  errorMessage: string | null;
}

export function validateRsvp(data: RsvpFormData): RsvpValidationResult {
  const trimmedName = data.guestName.trim();
  if (!trimmedName) {
    return {
      valid: false,
      errorMessage: 'Por favor, completá tu nombre y apellido para confirmar.',
    };
  }
  if (!data.attendance) {
    return {
      valid: false,
      errorMessage: 'Por favor, seleccioná si vas a asistir.',
    };
  }
  return { valid: true, errorMessage: null };
}

export function buildWhatsappConfirmationUrl(
  whatsappNumber: string,
  honoreeName: string,
  data: RsvpFormData,
): string {
  const cleanNumber = whatsappNumber.replace(/[^\d]/g, '');
  const lines = [
    `✨ *Confirmación — 15 Años de ${honoreeName}* ✨`,
    '',
    `• *Invitado/a:* ${data.guestName.trim()}`,
    `• *Asistencia:* ${data.attendance}`,
  ];

  const allergies = (data.allergies ?? '').trim();
  const note = (data.note ?? '').trim();

  if (allergies) {
    lines.push(`• *Alergias / Menú especial:* ${allergies}`);
  }
  if (note) {
    lines.push(`• *Mensaje:* ${note}`);
  }

  return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(lines.join('\n'))}`;
}
