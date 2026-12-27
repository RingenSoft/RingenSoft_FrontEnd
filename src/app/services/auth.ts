import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { Router } from '@angular/router';
import { environment } from '../../environments/environment';
import { LoginResponse } from './api.service';

interface LoginCredentials {
  username: string;
  password: string;
}

interface RegistroData {
  username: string;
  password: string;
  nombre_completo: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {

  private apiUrl = `${environment.apiUrl}/auth`;

  constructor(private http: HttpClient, private router: Router) {}

  login(credentials: LoginCredentials): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/login`, credentials).pipe(
      tap(response => this.guardarSesion(response))
    );
  }

  guardarSesion(sesion: LoginResponse): void {
    localStorage.setItem('token', sesion.access_token);
    localStorage.setItem('usuario', sesion.nombre);
    localStorage.setItem('rol', sesion.rol);
    localStorage.setItem('id_usuario', String(sesion.id_usuario));
    if (sesion.zona_habitual) this.setZonaHabitual(sesion.zona_habitual);
  }

  registro(datos: RegistroData): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/registro`, datos);
  }

  logout() {
    localStorage.clear();
    // Respuestas guardadas para uso offline: no deben quedar para el siguiente usuario
    if ('caches' in window) void caches.delete('fishroute-api-v1');
    this.router.navigate(['/login']);
  }

  estaAutenticado(): boolean {
    return !!localStorage.getItem('token');
  }

  esAdmin(): boolean {
    return localStorage.getItem('rol') === 'ADMIN';
  }

  getUsuarioActual(): string | null {
    return localStorage.getItem('usuario');
  }

  getIdUsuario(): string | null {
    return localStorage.getItem('id_usuario');
  }

  setZonaHabitual(zona: string): void {
    localStorage.setItem('zona_habitual', zona);
  }

  getZonaHabitual(): string {
    return localStorage.getItem('zona_habitual') ?? 'CHIMBOTE';
  }
}
