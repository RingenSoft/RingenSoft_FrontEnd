import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import {AuthService} from '../services/auth';

export const authGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.estaAutenticado()) {
    return true;
  } else {
    router.navigate(['/login']);
    return false;
  }
};

/** La portada es para quien aún no entra; con sesión se va directo a la carta. */
export const sinSesionGuard: CanActivateFn = () =>
  !inject(AuthService).estaAutenticado() || inject(Router).createUrlTree(['/mapa']);

/** Solo evita mostrar una página vacía: el permiso real lo comprueba el servidor. */
export const adminGuard: CanActivateFn = () =>
  inject(AuthService).esAdmin() || inject(Router).createUrlTree(['/mapa']);
