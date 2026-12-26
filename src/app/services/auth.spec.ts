import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from './auth';

describe('AuthService', () => {
  it('guarda la sesión al iniciar', () => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const auth = TestBed.inject(AuthService);
    auth.login({ username: 'ana', password: 'x' }).subscribe();
    TestBed.inject(HttpTestingController)
      .expectOne(r => r.url.endsWith('/auth/login'))
      .flush({ access_token: 't', nombre: 'Ana', rol: 'PESCADOR', id_usuario: 1 });
    expect(auth.estaAutenticado()).toBe(true);
    expect(auth.getUsuarioActual()).toBe('Ana');
  });
});
