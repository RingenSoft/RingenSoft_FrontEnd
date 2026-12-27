import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { ApiService } from '../../services/api.service';
import { SosButtonComponent } from './sos-button';

describe('SosButtonComponent', () => {
  function enviar(respuesta: Observable<unknown>): string {
    TestBed.configureTestingModule({
      imports: [SosButtonComponent],
      providers: [provideRouter([]), { provide: ApiService, useValue: { enviarSOS: () => respuesta } }],
    });
    const fixture = TestBed.createComponent(SosButtonComponent);
    fixture.componentInstance.visible.set(true);
    fixture.componentInstance.gpsEstado.set('ok');
    fixture.componentInstance.enviarSOS();
    fixture.detectChanges();
    return fixture.nativeElement.textContent;
  }

  it('confirma solo si el WhatsApp salió', () => {
    expect(enviar(of({ whatsapp_enviado: true, motivo: null }))).toContain('WhatsApp enviado');
  });

  it('avisa cuando no hay contacto', () => {
    const texto = enviar(of({ whatsapp_enviado: false, motivo: 'SIN_CONTACTO' }));
    expect(texto).toContain('Nadie fue notificado');
    expect(texto).toContain('canal 16');
  });

  it('avisa cuando no hay conexión', () => {
    expect(enviar(throwError(() => new Error('red')))).toContain('Nadie fue notificado');
  });
});
