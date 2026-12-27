import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { FlotaComponent } from './flota';

describe('FlotaComponent', () => {
  it('se crea y renderiza', () => {
    TestBed.configureTestingModule({
      imports: [FlotaComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const fixture = TestBed.createComponent(FlotaComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent.trim().length).toBeGreaterThan(0);
    fixture.destroy();
  });

  it('un doble clic no registra el mantenimiento dos veces', () => {
    TestBed.configureTestingModule({
      imports: [FlotaComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const flota = TestBed.createComponent(FlotaComponent).componentInstance;
    flota.nuevoMant.id_embarcacion = 'E-1';
    flota.nuevoMant.descripcion = 'Cambio de aceite';
    flota.agregarMantenimiento();
    flota.agregarMantenimiento();
    const envio = TestBed.inject(HttpTestingController).expectOne(r => r.method === 'POST');
    envio.flush({ id: 1 });
    expect(flota.guardando()).toBe(false);
  });

  it('las revisiones sin fecha no aparecen como próximas', () => {
    TestBed.configureTestingModule({
      imports: [FlotaComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const flota = TestBed.createComponent(FlotaComponent).componentInstance;
    flota.mantenimientos = [
      { id: 1, proxima_revision: '' },
      { id: 2, proxima_revision: '2099-02-01' },
      { id: 3, proxima_revision: '2099-01-01' },
    ] as typeof flota.mantenimientos;
    expect(flota.proximasRevisiones().map((m) => m.id)).toEqual([3, 2]);
  });
});
