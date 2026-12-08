import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/**
 * `/` es la landing solo sin sesión. Con sesión, la navegación ni activa el componente:
 * el recambio de documento al recargar lo hace el script de `index.html` antes de pintar.
 */
export const homeGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  if (!auth.isAuthenticated()) {
    return true;
  }
  return inject(Router).createUrlTree(['/dashboard']);
};
