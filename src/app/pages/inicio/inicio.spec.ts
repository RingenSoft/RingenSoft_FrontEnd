import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { enlaceWhatsapp } from '../../constants/contacto';
import { InicioComponent } from './inicio';

describe('InicioComponent', () => {
  it('pide nombre, teléfono y permiso antes de enviar, y envía una sola vez', () => {
    TestBed.configureTestingModule({
      imports: [InicioComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const fixture = TestBed.createComponent(InicioComponent);
    const pagina = fixture.componentInstance;
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    pagina.enviar();
    expect(pagina.error()).toContain('nombre');
    Object.assign(pagina.form, { nombre: 'Ana', telefono: '999888777' });
    pagina.enviar();
    expect(pagina.error()).toContain('casilla');
    http.expectNone((r) => r.url.endsWith('/contacto'));

    pagina.form.acepta = true;
    pagina.enviar();
    pagina.enviar();
    http.expectOne((r) => r.url.endsWith('/contacto')).flush({ mensaje: 'ok' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.gracias').textContent).toContain('999888777');
  });

  it('el enlace de WhatsApp lleva código de país', () => {
    expect(enlaceWhatsapp('999 888 777')).toBe('https://wa.me/51999888777');
    expect(enlaceWhatsapp('+51 999-888-777', 'Hola')).toBe('https://wa.me/51999888777?text=Hola');
  });
});
