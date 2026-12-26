import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { ActivatedRouteSnapshot, provideRouter, RouterStateSnapshot } from '@angular/router';
import { authGuard } from './auth-guard';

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
});
