import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { ErrorGlobalService } from '../services/error-global.service';
import { textoError } from '../utils/texto-error';

const MENSAJES: Record<number, string> = {
  0:   'Sin conexión con el servidor',
  400: 'Solicitud inválida',
  422: 'Hay datos no válidos',
  403: 'No tienes permiso para esta acción',
  404: 'Recurso no encontrado',
  429: 'Demasiadas solicitudes, intenta en un momento',
  500: 'Error interno del servidor',
  503: 'Servicio temporalmente no disponible',
};

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const errorSvc = inject(ErrorGlobalService);

  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      // Estas pantallas muestran su propio error junto al formulario
      const avisaSola = ['/auth/login', '/auth/registro', '/contacto'].some((r) => req.url.endsWith(r));
      if (!avisaSola) {
        const base = MENSAJES[err.status] ?? `Error ${err.status}`;
        const mensaje = textoError(err, base);
        errorSvc.mostrar(mensaje, 'error');
      }
      return throwError(() => err);
    })
  );
};
