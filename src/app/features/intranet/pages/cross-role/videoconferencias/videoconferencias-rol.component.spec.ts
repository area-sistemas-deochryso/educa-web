import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { UserProfileService } from '@core/services/user';
import { EstudianteVideoconferenciasComponent } from '@features/intranet/pages/estudiante/videoconferencias/estudiante-videoconferencias.component';
import { VideoconferenciasComponent } from './videoconferencias.component';
import { VideoconferenciasRolComponent } from './videoconferencias-rol.component';

@Component({ selector: 'app-estudiante-videoconferencias', standalone: true, template: 'vista-estudiante' })
class EstudianteStubComponent {}

@Component({ selector: 'app-videoconferencias', standalone: true, template: 'vista-compartida' })
class CompartidaStubComponent {}

describe('VideoconferenciasRolComponent', () => {
	const esEstudiante = signal(false);

	beforeEach(() => {
		TestBed.configureTestingModule({ providers: [{ provide: UserProfileService, useValue: { isEstudiante: esEstudiante } }] });
		TestBed.overrideComponent(VideoconferenciasRolComponent, {
			remove: { imports: [EstudianteVideoconferenciasComponent, VideoconferenciasComponent] },
			add: { imports: [EstudianteStubComponent, CompartidaStubComponent] },
		});
	});

	function render(): string {
		const fixture = TestBed.createComponent(VideoconferenciasRolComponent);
		fixture.detectChanges();
		return (fixture.nativeElement as HTMLElement).textContent ?? '';
	}

	it('el estudiante ve su pantalla', () => {
		esEstudiante.set(true);
		expect(render()).toContain('vista-estudiante');
	});

	it('el profesor y los demás roles siguen viendo la pantalla de siempre', () => {
		esEstudiante.set(false);
		const html = render();
		expect(html).toContain('vista-compartida');
		expect(html).not.toContain('vista-estudiante');
	});
});
