import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, finalize, of, switchMap } from 'rxjs';

import { RevisionDiaEstado, RevisionDiaSalon } from '@data/models';

import { DayReviewApiService } from './day-review-api.service';

/** Estado de «Cerrar el día» (`INV-AD10`) para la vista que lo provee. */
@Injectable()
export class DayReviewFacade {
	private readonly api = inject(DayReviewApiService);
	private readonly destroyRef = inject(DestroyRef);
	private readonly requests = new Subject<string | undefined>();
	private fecha: string | undefined;

	/** `null` = sin datos (cargando, o el servidor no respondió). */
	readonly review = signal<RevisionDiaEstado | null>(null);
	readonly loading = signal(false);
	readonly failed = signal(false);
	readonly busy = signal(false);

	constructor() {
		// * `switchMap`: al cambiar de día rápido solo cuenta la última respuesta.
		this.requests
			.pipe(
				switchMap((fecha) => this.api.getStatus(fecha).pipe(catchError(() => of(null)))),
				takeUntilDestroyed(),
			)
			.subscribe((review) => {
				this.review.set(review);
				this.failed.set(review === null);
				this.loading.set(false);
			});
	}

	/** `fecha` en `yyyy-mm-dd`; sin ella, hoy. */
	load(fecha?: string): void {
		if (fecha !== this.fecha) this.review.set(null);
		this.fecha = fecha;
		this.loading.set(true);
		this.failed.set(false);
		this.requests.next(fecha);
	}

	reload(): void {
		this.load(this.fecha);
	}

	close(salonId: number, done?: () => void): void {
		this.apply(this.api.close(salonId), done);
	}

	reopen(salonId: number, observacion?: string, done?: () => void): void {
		const fecha = this.review()?.fecha;
		if (fecha) this.apply(this.api.reopen(salonId, fecha, observacion), done);
	}

	private apply(request: Observable<RevisionDiaSalon>, done?: () => void): void {
		this.busy.set(true);
		request
			.pipe(
				takeUntilDestroyed(this.destroyRef),
				finalize(() => this.busy.set(false)),
			)
			.subscribe({
				next: (updated) => {
					this.replace(updated);
					done?.();
				},
				// * El estado pudo cambiar en el servidor (otro usuario, otra hora): se vuelve a leer.
				error: () => this.reload(),
			});
	}

	private replace(updated: RevisionDiaSalon): void {
		this.review.update(
			(review) =>
				review && {
					...review,
					salones: review.salones.map((s) => (s.salonId === updated.salonId ? updated : s)),
				},
		);
	}
}
