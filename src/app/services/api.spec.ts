import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApiService } from './api.service';

describe('ApiService', () => {
  it('consulta la temporada sin mandar filtros vacíos', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    TestBed.inject(ApiService)
      .getTemporadas({ especie: 'POTA', lat: -9.07, bodega: undefined, fecha: '' })
      .subscribe();
    const req = TestBed.inject(HttpTestingController).expectOne((r) => r.url.endsWith('/vedas'));
    expect(req.request.params.toString()).toBe('especie=POTA&lat=-9.07');
  });
});
