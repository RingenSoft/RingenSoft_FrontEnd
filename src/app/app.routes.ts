import { Routes } from '@angular/router';
import { adminGuard, authGuard, sinSesionGuard } from './guards/auth-guard';

export const routes: Routes = [
  // --- Rutas Públicas ---
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./pages/inicio/inicio').then(m => m.InicioComponent),
    canActivate: [sinSesionGuard]
  },
  {
    path: 'contacto',   // la misma página, abierta en el formulario: sirve para compartir el enlace
    loadComponent: () => import('./pages/inicio/inicio').then(m => m.InicioComponent)
  },
  {
    path: 'login',
    loadComponent: () => import('./pages/login/login').then(m => m.LoginComponent)
  },
  {
    path: 'registro',
    loadComponent: () => import('./pages/registro/registro').then(m => m.RegistroComponent)
  },

  // --- Rutas Privadas (Requieren Login) ---
  {
    path: 'dashboard',   // el panel y el mapa de calor viven ahora en la carta
    redirectTo: 'mapa'
  },
  {
    path: 'perfil',
    loadComponent: () => import('./pages/perfil/perfil').then(m => m.PerfilComponent),
    canActivate: [authGuard]
  },
  {
    path: 'planificador',
    loadComponent: () => import('./pages/planificador/planificador').then(m => m.PlanificadorComponent),
    canActivate: [authGuard]
  },
  {
    path: 'mapa-calor',
    redirectTo: 'mapa'
  },
  {
    path: 'mapa',
    loadComponent: () => import('./pages/mapa/mapa').then(m => m.MapaComponent),
    canActivate: [authGuard]
  },
  {
    path: 'flota',
    loadComponent: () => import('./pages/flota/flota').then(m => m.FlotaComponent),
    canActivate: [authGuard]
  },
  {
    path: 'reportes',
    loadComponent: () => import('./pages/reportes/reportes').then(m => m.ReportesComponent),
    canActivate: [authGuard]
  },
  {
    path: 'alertas',   // unida a 'Estado del mar'; se conserva para enlaces guardados
    redirectTo: 'condiciones'
  },
  {
    path: 'zona-pescadores',
    loadComponent: () => import('./pages/zona-pescadores/zona-pescadores').then(m => m.ZonaPescadoresComponent),
    canActivate: [authGuard]
  },
  {
    path: 'condiciones',
    loadComponent: () => import('./pages/condiciones/condiciones').then(m => m.CondicionesComponent),
    canActivate: [authGuard]
  },
  {
    path: 'rankings',
    loadComponent: () => import('./pages/rankings/rankings').then(m => m.RankingsComponent),
    canActivate: [authGuard]
  },
  {
    path: 'bitacora',
    loadComponent: () => import('./pages/bitacora/bitacora').then(m => m.BitacoraComponent),
    canActivate: [authGuard]
  },
  {
    path: 'solicitudes',
    loadComponent: () => import('./pages/solicitudes/solicitudes').then(m => m.SolicitudesComponent),
    canActivate: [authGuard, adminGuard]
  },
  { path: '**', redirectTo: 'mapa' },
];
