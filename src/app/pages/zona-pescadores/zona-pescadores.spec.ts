import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ZonaPescadoresComponent } from './zona-pescadores';

class WebSocketFalso {
  static OPEN = 1;
  static abiertos: WebSocketFalso[] = [];
  readyState = 1;
  onclose: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  constructor() {
    WebSocketFalso.abiertos.push(this);
  }
  send() {}
  close() {
    this.onclose?.();
  }
}

describe('ZonaPescadoresComponent', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('WebSocket', WebSocketFalso);
    WebSocketFalso.abiertos = [];
    localStorage.setItem('id_usuario', '7');
    TestBed.configureTestingModule({
      imports: [ZonaPescadoresComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('solo deja eliminar lo propio', () => {
    const fixture = TestBed.createComponent(ZonaPescadoresComponent);
    fixture.detectChanges();
    const base = { especie: 'BONITO', zona: 'ILO', descripcion: 'd', fecha: null, votos: 0 };
    TestBed.inject(HttpTestingController)
      .expectOne((r) => r.url.endsWith('/avistamientos'))
      .flush([{ ...base, id: 1, id_usuario: 7 }, { ...base, id: 2, id_usuario: 8 }]);
    const botones = [...fixture.nativeElement.querySelectorAll('.avistamiento button')];
    expect(botones.map((b) => b.textContent.trim())).toEqual(['Eliminar', 'Útil']);
    fixture.destroy();
  });

  it('el chat se reconecta si el servidor corta y no al salir de la página', () => {
    const fixture = TestBed.createComponent(ZonaPescadoresComponent);
    fixture.detectChanges();
    WebSocketFalso.abiertos[0].onclose!();
    vi.advanceTimersByTime(10000);
    expect(WebSocketFalso.abiertos.length).toBe(2);
    fixture.destroy();
    vi.advanceTimersByTime(60000);
    expect(WebSocketFalso.abiertos.length).toBe(2);
  });
});
