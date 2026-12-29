const ordinary = new Set(['standard', 'standard edition', '1st edition', 'first edition']);

// Most things are not a special edition, and to say so tells nobody anything.
export const isOrdinary = (edition: string): boolean => ordinary.has(edition.toLowerCase());
