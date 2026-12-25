// wa.me wants the full international number as digits only. Numbers typed
// without a country code are taken as Tunisian (eight digits).
export function whatsappHref(number: string): string | null {
  const digits = number.replace(/\D/g, '');
  if (!digits) return null;
  return `https://wa.me/${digits.length === 8 ? `216${digits}` : digits}`;
}

// A message from the admin with {age} in it ("... for my child ({age})."):
// the age group's label put in, or, on a page without one, "({age})" left out
export function fillAge(template: string, age: string | null): string {
  if (age) return template.replace(/\{age\}/g, age);
  return template.replace(/\s*\(\{age\}\)/g, '').replace(/\s*\{age\}/g, '');
}

// The WhatsApp link that opens a chat with the message already typed
export function whatsappMessageHref(number: string, message: string): string | null {
  const base = whatsappHref(number);
  if (!base) return null;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}
