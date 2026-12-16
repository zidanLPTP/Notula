import type { SesiPemilikAktif } from './middleware/auth.js';

declare global {
  namespace Express {
    interface Request {
      sesiPemilik?: SesiPemilikAktif;
    }
  }
}

export {};
