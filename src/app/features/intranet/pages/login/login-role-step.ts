import { ElementRef, Injector, afterNextRender, signal } from '@angular/core';
import type { RolOption } from '@intranet-shared/components/login';
import type { StorageService, UserRole } from '@core/services';

export type LoginStep = 'role' | 'credentials';

export interface LoginRoleStepDeps {
	storage: StorageService;
	injector: Injector;
	host: ElementRef<HTMLElement>;
	/** Aplica el rol elegido al formulario. */
	setRole: (role: UserRole) => void;
}

/** Wizard del login: 1) elegir rol, 2) credenciales; recuerda el último rol usado. */
export class LoginRoleStep {
	readonly step = signal<LoginStep>('role');
	/** true cuando el rol vino de la memoria del último login (se muestra 'Cambiar rol'). */
	readonly remembered = signal(false);

	constructor(private readonly deps: LoginRoleStepDeps) {}

	select(role: UserRole): void {
		this.deps.setRole(role);
		this.deps.storage.setLoginLastRole(role);
		this.remembered.set(false);
		this.goTo('credentials');
	}

	goTo(step: LoginStep): void {
		this.step.set(step);
		this.focus();
	}

	focus(): void {
		afterNextRender(
			() => {
				const root = this.deps.host.nativeElement;
				const target =
					this.step() === 'role'
						? (root.querySelector<HTMLElement>('.role-card.on') ?? root.querySelector<HTMLElement>('.role-card'))
						: root.querySelector<HTMLElement>('#login-dni');
				target?.focus();
			},
			{ injector: this.deps.injector },
		);
	}

	/** Si hay un rol recordado salta directo a credenciales. */
	restore(roles: RolOption[]): void {
		const match = roles.find((r) => r.value === this.deps.storage.getLoginLastRole());
		if (!match) return;
		this.deps.setRole(match.value);
		this.remembered.set(true);
		this.step.set('credentials');
	}
}
