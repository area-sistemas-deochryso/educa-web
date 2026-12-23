import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, of } from 'rxjs';

import { AuditoriaCorreosService } from '../../auditoria-correos/services/auditoria-correos.service';
import type { AuditoriaCorreoAsistenciaDto } from '../../auditoria-correos/models';
import type { UsuarioLista } from '../models';
import { UsersService } from '../services/usuarios.service';
import { buildCalidadCards, totalProblemas } from './personas-calidad.logic';

/** Carga las dos fuentes de calidad (lista completa de personas y auditoría de correos) y deriva las tarjetas. */
@Injectable()
export class PersonasCalidadFacade {
	private readonly usersApi = inject(UsersService);
	private readonly auditoriaApi = inject(AuditoriaCorreosService);
	private readonly destroyRef = inject(DestroyRef);

	private readonly usuarios = signal<UsuarioLista[] | null>(null);
	private readonly auditoria = signal<AuditoriaCorreoAsistenciaDto[] | null>(null);
	private readonly loadedOnce = signal(false);

	readonly loading = signal(false);
	readonly cards = computed(() => buildCalidadCards({ usuarios: this.usuarios(), auditoria: this.auditoria() }));
	readonly total = computed(() => totalProblemas(this.cards()));
	/** Ninguna fuente respondió: se muestra el estado de error. */
	readonly failed = computed(() => this.loadedOnce() && this.usuarios() === null && this.auditoria() === null);
	/** Alguna fuente falló: las tarjetas que dependen de ella se omiten. */
	readonly partial = computed(() => this.loadedOnce() && (this.usuarios() === null) !== (this.auditoria() === null));

	load(): void {
		if (this.loading()) return;
		this.loading.set(true);
		forkJoin({
			usuarios: this.usersApi.listarUsuarios().pipe(catchError(() => of(null))),
			auditoria: this.auditoriaApi.listar().pipe(catchError(() => of(null))),
		})
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe(({ usuarios, auditoria }) => {
				this.usuarios.set(Array.isArray(usuarios) ? usuarios : null);
				this.auditoria.set(Array.isArray(auditoria) ? auditoria : null);
				this.loadedOnce.set(true);
				this.loading.set(false);
			});
	}
}
