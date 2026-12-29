import { Injectable } from '@angular/core';

/** Copiar al portapapeles y compartir enlaces; ninguno lanza: avisan si no se pudo. */
@Injectable({ providedIn: 'root' })
export class ShareService {
  async copy(text: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }

  async share(url: string, text: string): Promise<boolean> {
    try {
      if (typeof navigator.share !== 'function') {
        return false;
      }
      await navigator.share({ title: 'Truco a 3', text, url });
      return true;
    } catch {
      return false;
    }
  }
}
