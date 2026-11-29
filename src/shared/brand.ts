/**
 * Identità del sito. Un solo punto di verità per brand, descrizione e
 * dominio dell'email sintetica usata da better-auth.
 */
export interface Brand {
  readonly name: string;
  readonly description: string;
  readonly emailDomain: string;
}

export const BRAND = {
  name: 'Orchard',
  description: 'Archivio personale dei corsi Swift, con progressi e note.',
  emailDomain: 'orchard.local',
} as const satisfies Brand;
