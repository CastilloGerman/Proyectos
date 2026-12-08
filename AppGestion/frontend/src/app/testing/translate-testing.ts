import { Provider } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';

/** Servicio de traducción en memoria para tests. Las claves se cargan con setTranslation. */
export function provideTranslateTesting(): Provider[] {
  return provideTranslateService({
    fallbackLang: 'es',
    lang: 'es',
  });
}
