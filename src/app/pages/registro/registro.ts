import { ChangeDetectorRef, Component } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import {AuthService} from '../../services/auth';
import { CartaCostaComponent } from '../../components/carta-costa/carta-costa';

@Component({
  selector: 'app-registro',
  standalone: true,
  imports: [FormsModule, CommonModule, RouterLink, CartaCostaComponent],
  templateUrl: 'registro.html',
  styleUrl: 'registro.css'
})
export class RegistroComponent {
  usuario: string = '';
  password: string = '';
  nombre: string = '';
  telefono: string = '';

  mensaje: string = '';
  error: boolean = false;
  cargando: boolean = false;

  constructor(
    private auth: AuthService,
    private router: Router,
    private cdr: ChangeDetectorRef,   // sin zone.js hay que avisar del cambio tras cada respuesta
  ) {}

  registrar() {
    if (!this.usuario || !this.password || !this.nombre) {
      this.mostrarError('Completa los campos obligatorios');
      return;
    }
    if (this.password.length < 6) {
      this.mostrarError('La contraseña debe tener al menos 6 caracteres');
      return;
    }

    this.cargando = true;
    this.mensaje = '';

    const datos: any = {
      username: this.usuario,
      password: this.password,
      nombre_completo: this.nombre,
    };
    if (this.telefono) datos.telefono = this.telefono;

    this.auth.registro(datos).subscribe({
      next: (res) => {
        this.error = false;
        this.mensaje = '¡Cuenta creada con éxito! Redirigiendo...';
        this.cdr.markForCheck();
        setTimeout(() => {
          this.router.navigate(['/login']);
        }, 2000);
      },
      error: (err) => {
        this.cargando = false;
        if (err.status === 400) {
          this.mostrarError('El nombre de usuario ya existe.');
        } else {
          this.mostrarError('Error al conectar con el servidor.');
        }
      }
    });
  }

  mostrarError(msg: string) {
    this.error = true;
    this.mensaje = msg;
    this.cargando = false;
    this.cdr.markForCheck();
  }
}
