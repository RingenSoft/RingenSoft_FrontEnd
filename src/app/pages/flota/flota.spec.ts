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
});
