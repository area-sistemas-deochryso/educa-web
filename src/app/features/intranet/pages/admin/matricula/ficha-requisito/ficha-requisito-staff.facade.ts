// #region Imports
import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { logger } from '@core/helpers';
import { type ErrorHttpAbrir, mensajeDeErrorAbrir } from '../fichas/fichas-alumnos.logic';
import { FichasApiService } from '../services/fichas-api.service';
import { type FaltanteFichaStaff, rutaFicha } from '@shared/utils';
// #endregion

/**
 * Abre la ficha de un alumno desde el aviso de cobro (xrepo-125 F12, INV-PG29). Se provee a nivel de componente.
 * `POST /api/pagos/fichas/estudiantes/{id}` es idempotente: si la ficha ya existe la devuelve sin cambiarla. Una a la
 * vez, para que un doble toque no cree dos pedidos. El 4xx no se reintenta.
 */
@Injectable()
export class FichaRequisitoStaffFacade {
	private readonly api = inject(FichasApiService);
	private readonly router = inject(Router);

	/** Alumno cuya ficha se está abriendo. */
	readonly abriendo = signal<number | null>(null);
	readonly errorAbrir = signal<string | null>(null);

	/** Abre la ficha y va a completarla; firmarla es el paso siguiente, ya desde la ficha. */
	async abrir(f: FaltanteFichaStaff): Promise<void> {
		if (this.abriendo() !== null) return;
		this.abriendo.set(f.estudianteId);
		this.errorAbrir.set(null);
		try {
			const ficha = await firstValueFrom(this.api.abrirDeAlumno(f.estudianteId, f.anio, f.periodo));
			await this.router.navigate(rutaFicha(ficha.id));
		} catch (err) {
			// Sin datos de la ficha ni del alumno en el log: solo el status.
			logger.error('[FichaRequisitoStaffFacade] Error al abrir la ficha del alumno', (err as ErrorHttpAbrir).status);
			this.errorAbrir.set(mensajeDeErrorAbrir(err as ErrorHttpAbrir));
		} finally {
			this.abriendo.set(null);
		}
	}
}
