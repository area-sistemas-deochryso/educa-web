import { Injectable, inject } from '@angular/core';
import { map, type Observable } from 'rxjs';

import type { EstadoCuenta } from '@data/models';
import { ClassroomsAdminApiService } from '@features/intranet/pages/admin/classrooms/services/salones-admin-api.service';
import { PagosApiService } from '@features/intranet/pages/admin/pagos/services/pagos-api.service';
import { HubQueryCache } from '@features/intranet/pages/section-hub/widgets/hub-query-cache.service';
import type { UsuarioDetalle } from '../../models';
import { asistenciaMesFromSalon, monthKey, type AsistenciaMesView } from './usuario-perfil.logic';

const PERFIL_TTL_MS = 60_000;

/**
 * Consultas de la pestaña «Resumen» del perfil. Cada una va por `HubQueryCache` con clave por persona
 * (60 s): abrir y cerrar la pestaña, o volver a la misma persona, no repite la petición.
 */
@Injectable({ providedIn: 'root' })
export class UsuarioPerfilFacade {
	private readonly cache = inject(HubQueryCache);
	private readonly pagosApi = inject(PagosApiService);
	private readonly salonesApi = inject(ClassroomsAdminApiService);

	/** Estado de cuenta del estudiante (`GET /api/pagos/estudiantes/{id}/estado-cuenta`). */
	getEstadoCuenta(estudianteId: number, force = false): Observable<EstadoCuenta> {
		return this.cache.get(`perfil:pagos:${estudianteId}`, () => this.pagosApi.estadoCuenta(estudianteId), {
			ttlMs: PERFIL_TTL_MS,
			force,
		});
	}

	/**
	 * Asistencia del mes de un estudiante. El endpoint existente devuelve el salón completo; aquí se reduce a
	 * la fila de la persona. `null` si no hay grado/sección que consultar o el servidor no envió su resumen.
	 */
	getAsistenciaMes(usuario: Pick<UsuarioDetalle, 'id' | 'grado' | 'seccion'>, hoy: Date, force = false): Observable<AsistenciaMesView | null> | null {
		const { grado, seccion } = usuario;
		if (!grado?.trim() || !seccion?.trim()) return null;
		return this.cache.get(
			`perfil:asistencia:${usuario.id}:${monthKey(hoy)}`,
			() =>
				this.salonesApi
					.getAsistenciaMensual(grado, seccion, hoy.getMonth() + 1, hoy.getFullYear())
					.pipe(map((lista) => asistenciaMesFromSalon(lista, usuario.id))),
			{ ttlMs: PERFIL_TTL_MS, force },
		);
	}

	/** Descarta lo cacheado de una persona (tras guardar cambios que afectan pagos o asistencia). */
	invalidate(usuarioId: number): void {
		this.cache.invalidate(`perfil:pagos:${usuarioId}`);
		this.cache.invalidate(`perfil:asistencia:${usuarioId}:`);
	}
}
