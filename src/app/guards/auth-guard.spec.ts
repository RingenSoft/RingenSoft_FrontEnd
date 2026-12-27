import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { ActivatedRouteSnapshot, provideRouter, RouterStateSnapshot } from '@angular/router';
import { adminGuard, authGuard, sinSesionGuard } from './auth-guard';

describe('authGuard', () => {
  const ejecutar = () =>
    TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideRouter([{ path: 'login', children: [] }])],
    });
  });

  it('bloquea sin sesión', () => expect(ejecutar()).toBe(false));

  it('permite con token', () => {
    localStorage.setItem('token', 'x');
    expect(ejecutar()).toBe(true);
  });

  it('la portada es solo sin sesión y las solicitudes solo para el administrador', () => {
    const correr = (g: typeof authGuard) =>
      TestBed.runInInjectionContext(() => String(g({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)));
    expect(correr(sinSesionGuard)).toBe('true');
    expect(correr(adminGuard)).toBe('/mapa');
    localStorage.setItem('token', 'x');
    localStorage.setItem('rol', 'ADMIN');
    expect(correr(sinSesionGuard)).toBe('/mapa');
    expect(correr(adminGuard)).toBe('true');
  });
});
