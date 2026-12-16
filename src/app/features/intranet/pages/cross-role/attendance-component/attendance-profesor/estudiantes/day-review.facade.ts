import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, catchError, finalize, of } from 'rxjs';

import { RevisionDiaEstado, RevisionDiaSalon } from '@data/models';
import { DayReviewApiService } from '@intranet-shared/services';

/** Estado de «Cerrar el día» (`INV-AD10`) para la vista que lo provee. */
@Injectable()
export class DayReviewFacade {
	private readonly api = inject(DayReviewApiService);
	private readonly destroyRef = inject(DestroyRef);

	/** `null` = sin datos (cargando, o el servidor aún no tiene el endpoint). */
	readonly review = signal<RevisionDiaEstado | null>(null);
	readonly busy = signal(false);

	load(): void {
		this.api
			.getToday()
			.pipe(
				catchError(() => of(null)),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe((review) => this.review.set(review));
	}

	close(salonId: number): void {
		this.apply(this.api.close(salonId));
	}

	reopen(salonId: number): void {
		const fecha = this.review()?.fecha;
		if (fecha) this.apply(this.api.reopen(salonId, fecha));
	}

	private apply(request: Observable<RevisionDiaSalon>): void {
		this.busy.set(true);
		request
			.pipe(
				takeUntilDestroyed(this.destroyRef),
				finalize(() => this.busy.set(false)),
			)
			.subscribe({
				next: (updated) => this.replace(updated),
				// * El estado pudo cambiar en el servidor (otro usuario, otra hora): se vuelve a leer.
				error: () => this.load(),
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
