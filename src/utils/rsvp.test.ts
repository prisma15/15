import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWhatsappConfirmationUrl, validateRsvp } from './rsvp';

test('validateRsvp rejects empty name or missing attendance choice', () => {
  assert.equal(validateRsvp({ guestName: '   ', attendance: 'Sí, ahí estaré' }).valid, false);
  assert.equal(validateRsvp({ guestName: 'Sofía', attendance: '' }).valid, false);
  assert.equal(
    validateRsvp({ guestName: 'Sofía Martínez', attendance: 'Sí, ahí estaré' }).valid,
    true,
  );
});

test('buildWhatsappConfirmationUrl includes required fields and omits empty optional lines', () => {
  const url = buildWhatsappConfirmationUrl('5493834960352', 'Milena Aylen Aguilar', {
    guestName: ' Sofía Martínez ',
    attendance: 'Sí, ahí estaré',
    allergies: 'Celíaca',
    note: '',
  });

  assert.ok(url.startsWith('https://wa.me/5493834960352?text='));
  const decoded = decodeURIComponent(url.split('text=')[1]);
  assert.match(decoded, /Invitado\/a:\* Sofía Martínez/);
  assert.match(decoded, /Asistencia:\* Sí, ahí estaré/);
  assert.match(decoded, /Alergias \/ Menú especial:\* Celíaca/);
  assert.doesNotMatch(decoded, /Mensaje:/);
});
