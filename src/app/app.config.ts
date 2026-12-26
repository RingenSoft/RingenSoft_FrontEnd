import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withNavigationErrorHandler } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';

import { routes } from './app.routes';
import { authInterceptor } from './interceptors/auth.interceptor';
import { errorInterceptor } from './interceptors/error.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      // Tras un deploy, una pestaña abierta pide archivos que ya no existen: se carga la versión nueva
      withNavigationErrorHandler((e) => {
        if (/dynamically imported module|module script failed/i.test(String(e.error))) {
          window.location.assign(e.url);
        }
      }),
    ),
    provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
  ]
};
