import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import type { DniCuotaEstado } from '@data/models';
import { FichasApiService } from '../services/fichas-api.service';

/** Cuota de consulta de DNI para el aviso de la ficha (xrepo-130 F4): solo lectura, la calcula el servidor. */
@Injectable({ providedIn: 'root' })
export class FichaCuotaDniFacade {
	private readonly api = inject(FichasApiService);

	cuota(): Observable<DniCuotaEstado> {
		return this.api.cuotaDni();
	}
}
