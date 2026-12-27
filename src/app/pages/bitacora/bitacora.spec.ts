import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BitacoraComponent } from './bitacora';

function crear(params: Record<string, string>) {
  TestBed.configureTestingModule({
    imports: [BitacoraComponent],
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(params) } } },
    ],
  });
  const fixture = TestBed.createComponent(BitacoraComponent);
  fixture.detectChanges();
  return { c: fixture.componentInstance, http: TestBed.inject(HttpTestingController) };
}

describe('BitacoraComponent', () => {
  it('abre el registro de la ruta del enlace y la envía, aunque no haya captura', () => {
    const { c, http } = crear({ ruta: '7', especie: 'PERICO', kilos: '0' });
    expect(c.mostrarForm()).toBe(true);
    c.guardarEntrada();
    const { body } = http.expectOne((r) => r.method === 'POST' && r.url.endsWith('/bitacora')).request;
    expect(body).toMatchObject({ id_ruta: 7, especie: 'PERICO', kilos: 0 });
  });

  it('una captura suelta exige kilos', () => {
    const { c, http } = crear({ regreso: '1' });
    c.guardarEntrada();
    expect(c.mensajeError).toBeTruthy();
    http.expectNone((r) => r.method === 'POST');
  });
});
