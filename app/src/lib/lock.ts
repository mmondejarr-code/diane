// The lock on this device: Face ID (a passkey kept by the phone) with a PIN as backup.
// It is a privacy screen for someone holding your unlocked phone. Your account and the
// database rules are what keep your entries from everyone else.
import { t } from "./i18n";

const KEY = "diane:lock";
export interface LockSettings { pinHash: string; salt: string; credentialId?: string; minutes: number; digits?: number }

export const lockSettings = (): LockSettings | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? ""); } catch { return null; } };
export const lockOff = () => { localStorage.removeItem(KEY); localStorage.removeItem("diane:lock-tries"); };

const b64 = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b)));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function hash(pin: string, salt: string) {
  return b64(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(salt + ":" + pin)));
}

export async function faceIdAvailable(): Promise<boolean> {
  try { return !!window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch { return false; }
}

export async function setLock(pin: string, useFaceId: boolean, name: string): Promise<string | null> {
  const salt = b64(crypto.getRandomValues(new Uint8Array(16)).buffer);
  const s: LockSettings = { pinHash: await hash(pin, salt), salt, minutes: 5, digits: pin.length };
  localStorage.setItem(KEY, JSON.stringify(s)); // the PIN is on before Face ID is even asked
  if (useFaceId) {
    try {
      const cred = (await navigator.credentials.create({
        publicKey: {
          challenge: crypto.getRandomValues(new Uint8Array(32)),
          rp: { name: "Diane" },
          user: { id: crypto.getRandomValues(new Uint8Array(16)), name: name || "Diane", displayName: name || "Diane" },
          pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
          authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" },
          timeout: 60000,
        },
      })) as PublicKeyCredential | null;
      if (cred) { s.credentialId = b64(cred.rawId); localStorage.setItem(KEY, JSON.stringify(s)); }
    } catch { return t("Face ID wasn't set up. The PIN is on and works.", "Face ID no quedó, pero el PIN ya está activo."); }
  }
  return null;
}

// Five wrong tries are free; after that, half a minute to think, doubling up to five minutes.
const TRIES = "diane:lock-tries";
const tries = (): { n: number; until: number } => { try { return JSON.parse(localStorage.getItem(TRIES) ?? ""); } catch { return { n: 0, until: 0 }; } };
export const waitLeft = () => Math.max(0, Math.ceil((tries().until - Date.now()) / 1000));
export async function checkPin(pin: string, final = true) {
  const s = lockSettings();
  if (!s || waitLeft()) return false;
  if ((await hash(pin, s.salt)) === s.pinHash) {
    localStorage.removeItem(TRIES);
    if (!s.digits) localStorage.setItem(KEY, JSON.stringify({ ...s, digits: pin.length })); // locks set before we kept the length
    return true;
  }
  if (final) { const n = tries().n + 1; localStorage.setItem(TRIES, JSON.stringify({ n, until: n < 5 ? 0 : Date.now() + Math.min(300, 30 * 2 ** (n - 5)) * 1000 })); }
  return false;
}

export async function unlockWithFaceId(): Promise<boolean> {
  const s = lockSettings();
  if (!s?.credentialId) return false;
  try {
    const got = await navigator.credentials.get({
      publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: "public-key", id: unb64(s.credentialId) }], userVerification: "required", timeout: 60000 },
    });
    return !!got;
  } catch { return false; }
}
