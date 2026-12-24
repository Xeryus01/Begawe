export const containsContact = (text: string) =>
  /(?:\+?62|0)[\s.-]*8(?:[\s.-]*\d){7,11}/.test(text) || /\b(?:wa\.me|t\.me|https?:\/\/|www\.|instagram\.com)/i.test(text);
