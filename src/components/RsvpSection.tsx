import { Check, ExternalLink, MessageCircle } from 'lucide-react';
import { FormEvent, useRef, useState } from 'react';
import { INVITATION_CONFIG } from '../config/invitation';
import {
  AttendanceChoice,
  buildWhatsappConfirmationUrl,
  validateRsvp,
} from '../utils/rsvp';

const ATTENDANCE_OPTIONS: AttendanceChoice[] = [
  'Sí, ahí estaré',
  'No podré asistir',
];

export function RsvpSection() {
  const [guestName, setGuestName] = useState('');
  const [attendance, setAttendance] = useState<AttendanceChoice | ''>('');
  const [allergies, setAllergies] = useState('');
  const [note, setNote] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submittedUrl, setSubmittedUrl] = useState<string | null>(null);

  const hiddenLinkRef = useRef<HTMLAnchorElement | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const validation = validateRsvp({
      guestName,
      attendance,
      allergies,
      note,
    });

    if (!validation.valid) {
      setErrorMessage(validation.errorMessage);
      setSubmittedUrl(null);
      return;
    }

    setErrorMessage(null);
    const whatsappUrl = buildWhatsappConfirmationUrl(
      INVITATION_CONFIG.whatsappNumber,
      INVITATION_CONFIG.honoreeName,
      { guestName, attendance, allergies, note },
    );
    setSubmittedUrl(whatsappUrl);

    // Trigger via anchor tag for reliable iOS/Android Safari & Chrome behavior without window.open
    if (hiddenLinkRef.current) {
      hiddenLinkRef.current.href = whatsappUrl;
      hiddenLinkRef.current.click();
    }
  };

  return (
    <section
      id="rsvp-section"
      aria-labelledby="rsvp-heading"
      className="mt-20 sm:mt-24 scroll-mt-20"
    >
      <div className="glass-panel glass-panel-blur rounded-3xl p-6 sm:p-9 text-center">
        <p className="text-sm sm:text-base uppercase tracking-[0.22em] text-[#dfc084] font-medium mb-2">
          Confirmación de asistencia
        </p>
        <h2
          id="rsvp-heading"
          className="font-serif-elegant text-4xl sm:text-5xl text-[#f6ecde] mb-3 [text-wrap:balance]"
        >
          ¡Tu presencia es muy importante!
        </h2>
        <p className="text-base text-[#f6ecde]/82 mb-7 max-w-md mx-auto leading-relaxed">
          Completá tus datos y enviá tu confirmación directo por WhatsApp.
        </p>

        <form onSubmit={handleSubmit} noValidate className="text-left space-y-4">
          <div>
            <label
              htmlFor="guest-name"
              className="block text-xs sm:text-sm uppercase tracking-[0.14em] text-[#f5b7c8] font-medium mb-1.5"
            >
              Nombre y apellido <span className="text-[#ff7fa3]">*</span>
            </label>
            <input
              id="guest-name"
              name="guestName"
              type="text"
              required
              autoComplete="name"
              value={guestName}
              onChange={(e) => {
                setGuestName(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder="Ej: Sofía Martínez"
              className="w-full min-h-[48px] bg-[#0c0910]/80 border border-[#f5b7c8]/28 rounded-xl px-4 py-3 text-base text-[#f6ecde] placeholder:text-[#f6ecde]/45 focus:outline-none focus:border-[#ff7fa3] focus:ring-2 focus:ring-[#ff7fa3]/25 transition-all"
            />
          </div>

          <fieldset>
            <legend className="block text-xs sm:text-sm uppercase tracking-[0.14em] text-[#f5b7c8] font-medium mb-2">
              ¿Vas a asistir? <span className="text-[#ff7fa3]">*</span>
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ATTENDANCE_OPTIONS.map((option) => {
                const isSelected = attendance === option;
                return (
                  <label
                    key={option}
                    className={`relative min-h-[48px] flex items-center gap-3 px-4 py-3 rounded-xl border cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-[#ff7fa3]/15 border-[#ff7fa3] shadow-[0_0_16px_rgba(255,127,163,0.22)]'
                        : 'bg-[#0c0910]/80 border-[#f5b7c8]/25 hover:border-[#dfc084]/55'
                    }`}
                  >
                    <input
                      type="radio"
                      name="attendance"
                      value={option}
                      checked={isSelected}
                      onChange={() => {
                        setAttendance(option);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      className="sr-only"
                    />
                    <span
                      aria-hidden="true"
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-all ${
                        isSelected
                          ? 'bg-gradient-to-br from-[#f69cb8] to-[#e05686] border-transparent'
                          : 'border-[1.5px] border-[#f5b7c8]/55'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 text-white stroke-[3]" />}
                    </span>
                    <span className="text-sm sm:text-base text-[#f6ecde] font-medium">
                      {option}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div>
            <label
              htmlFor="guest-allergies"
              className="block text-xs sm:text-sm uppercase tracking-[0.14em] text-[#f6ecde]/85 font-medium mb-1.5"
            >
              Alergias o menú especial{' '}
              <span className="text-xs normal-case tracking-normal text-[#f6ecde]/55">
                (opcional)
              </span>
            </label>
            <input
              id="guest-allergies"
              name="guestAllergies"
              type="text"
              value={allergies}
              onChange={(e) => setAllergies(e.target.value)}
              placeholder="Ej: Celíaco, vegetariano, alergia a frutos secos..."
              className="w-full min-h-[48px] bg-[#0c0910]/80 border border-[#f5b7c8]/28 rounded-xl px-4 py-3 text-base text-[#f6ecde] placeholder:text-[#f6ecde]/45 focus:outline-none focus:border-[#ff7fa3] focus:ring-2 focus:ring-[#ff7fa3]/25 transition-all"
            />
          </div>

          <div>
            <label
              htmlFor="guest-note"
              className="block text-xs sm:text-sm uppercase tracking-[0.14em] text-[#f6ecde]/85 font-medium mb-1.5"
            >
              Mensaje o aclaración{' '}
              <span className="text-xs normal-case tracking-normal text-[#f6ecde]/55">
                (opcional)
              </span>
            </label>
            <textarea
              id="guest-note"
              name="guestNote"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Un mensajito para Milena o cualquier dato útil..."
              className="w-full bg-[#0c0910]/80 border border-[#f5b7c8]/28 rounded-xl px-4 py-3 text-base text-[#f6ecde] placeholder:text-[#f6ecde]/45 focus:outline-none focus:border-[#ff7fa3] focus:ring-2 focus:ring-[#ff7fa3]/25 transition-all resize-none"
            />
          </div>

          {errorMessage && (
            <p
              role="alert"
              className="text-sm text-[#ffb0c6] bg-[#ff7fa3]/12 border border-[#ff7fa3]/40 rounded-xl px-4 py-3"
            >
              {errorMessage}
            </p>
          )}

          <button
            type="submit"
            className="w-full min-h-[52px] inline-flex items-center justify-center gap-2.5 px-5 py-3.5 rounded-full text-sm sm:text-base font-semibold tracking-wide text-white bg-gradient-to-br from-[#1ea851] to-[#127939] shadow-[0_10px_26px_rgba(22,163,74,0.4)] hover:from-[#22bd5c] hover:to-[#158841] hover:shadow-[0_14px_30px_rgba(34,197,94,0.52)] active:scale-[0.99] transition-all cursor-pointer mt-2 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4ade80]"
          >
            <MessageCircle className="w-5 h-5 shrink-0" />
            <span>Confirmar por WhatsApp</span>
          </button>

          <a
            ref={hiddenLinkRef}
            href={submittedUrl ?? '#'}
            target="_blank"
            rel="noopener noreferrer"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
          >
            WhatsApp
          </a>

          {submittedUrl && (
            <div
              role="status"
              className="mt-3 rounded-2xl bg-[#dfc084]/12 border border-[#dfc084]/45 p-4 text-center space-y-2"
            >
              <p className="text-xs text-[#f6ecde]/90">
                ¡Listo, <span className="font-semibold">{guestName.trim()}</span>! Si WhatsApp no se abrió automáticamente, tocá el botón debajo:
              </p>
              <a
                href={submittedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full text-xs font-semibold text-[#f6ecde] bg-[#140f18] border border-[#dfc084]/60 hover:bg-[#dfc084]/20 transition-colors"
              >
                <span>Abrir WhatsApp ahora</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}
        </form>
      </div>
    </section>
  );
}
