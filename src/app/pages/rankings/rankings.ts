import { Component, OnInit, ChangeDetectorRef, DestroyRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ApiService } from '../../services/api.service';
import { SidebarComponent } from '../../components/sidebar/sidebar';

@Component({
  selector: 'app-rankings',
  standalone: true,
  imports: [CommonModule, RouterLink, SidebarComponent],
  templateUrl: 'rankings.html',
})
export class RankingsComponent implements OnInit {

  ranking:  any[] = [];
  cargando  = true;

  readonly anio = new Date().getFullYear();
  readonly LOGROS: { nombre: string; desc: string; req: (u: any, idx?: number) => boolean }[] = [
    { nombre: 'Primer Pez',        desc: 'Registra tu primera captura',      req: u => u.total_rutas >= 1 },
    { nombre: 'Veterano del Mar',   desc: 'Completa 10 salidas',              req: u => u.total_rutas >= 10 },
    { nombre: 'Gran Captura',       desc: 'Trae 5 TM o más en una sola salida',   req: u => u.mejor_captura >= 5 },
    { nombre: 'Gran Navegante',     desc: 'Navega más de 1,000 km en total',  req: u => u.total_km >= 1000 },
    { nombre: 'Líder de Flota',     desc: 'Sé el #1 en captura total',        req: (_u, idx = 0) => idx === 0 },
    { nombre: 'Pescador Constante', desc: 'Completa 5 salidas o más',         req: u => u.total_rutas >= 5 },
  ];

  private readonly destroyRef = inject(DestroyRef);

  constructor(private api: ApiService, private cdr: ChangeDetectorRef) {}

  ngOnInit() {
    this.api.getRankings()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data: any) => {
          this.ranking  = data.ranking || [];
          this.cargando = false;
          this.cdr.detectChanges();
        },
        error: () => { this.cargando = false; this.cdr.detectChanges(); }
      });
  }

  logrosDe(usuario: any, idx: number): string {
    return this.LOGROS.filter(l => l.req(usuario, idx)).map(l => l.nombre).join(', ');
  }
}
