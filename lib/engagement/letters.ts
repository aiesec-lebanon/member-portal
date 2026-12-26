import { randomInt } from "node:crypto";

// No I, O, 0 or 1, so a code read aloud or typed from paper can't be mistaken.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export const newLetterCode = () => Array.from({ length: 12 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

export const showCode = (code: string) => code.match(/.{4}/g)!.join("-");

export function readCode(input: string): string | null {
  const code = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return /^[A-HJ-NP-Z2-9]{12}$/.test(code) ? code : null;
}
