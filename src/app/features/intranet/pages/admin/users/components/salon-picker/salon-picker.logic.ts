import type { SalonListDto } from '@features/intranet/pages/admin/schedules/models/salon.interface';

export interface SalonSectionNode {
	salonId: number;
	seccion: string;
	estudiantes: number;
}

export interface SalonGradeNode {
	gradoId: number;
	grado: string;
	sections: SalonSectionNode[];
}

export interface SalonSedeNode {
	sedeId: number;
	sede: string;
	grades: SalonGradeNode[];
}

/** Sedes presentes en la lista, ordenadas por nombre. */
export function listSedes(salones: readonly SalonListDto[]): { sedeId: number; sede: string }[] {
	const map = new Map<number, string>();
	for (const s of salones) map.set(s.sedeId, s.sede);
	return [...map.entries()].map(([sedeId, sede]) => ({ sedeId, sede })).sort((a, b) => a.sede.localeCompare(b.sede, 'es'));
}

interface GradeAcc extends SalonGradeNode {
	orden: number;
}

/** Años lectivos presentes, del más reciente al más antiguo. */
export function listYears(salones: readonly SalonListDto[]): number[] {
	return [...new Set(salones.map((s) => s.anio))].sort((a, b) => b - a);
}

/** Año a mostrar al abrir: el del salón elegido; si no, el año actual (o el más cercano anterior); si no, el más reciente. */
export function defaultYear(salones: readonly SalonListDto[], salonId: number | null, currentYear = new Date().getFullYear()): number | null {
	const selected = salones.find((s) => s.salonId === salonId);
	if (selected) return selected.anio;
	const years = listYears(salones);
	return years.find((y) => y <= currentYear) ?? years[years.length - 1] ?? null;
}

/** Árbol sede → grado → sección. `sedeId` y `anio` filtran; `null` no filtra por ese eje. */
export function buildSalonTree(
	salones: readonly SalonListDto[],
	sedeId: number | null,
	anio: number | null = null,
): SalonSedeNode[] {
	const sedes = new Map<number, { sede: string; grades: Map<number, GradeAcc> }>();
	for (const s of salones) {
		if (sedeId !== null && s.sedeId !== sedeId) continue;
		if (anio !== null && s.anio !== anio) continue;
		const sede = sedes.get(s.sedeId) ?? { sede: s.sede, grades: new Map<number, GradeAcc>() };
		const grade = sede.grades.get(s.gradoId) ?? { gradoId: s.gradoId, grado: s.grado, orden: s.gradoOrden, sections: [] };
		grade.sections.push({ salonId: s.salonId, seccion: s.seccion, estudiantes: s.totalEstudiantes });
		sede.grades.set(s.gradoId, grade);
		sedes.set(s.sedeId, sede);
	}
	return [...sedes.entries()]
		.map(([id, v]) => ({
			sedeId: id,
			sede: v.sede,
			grades: [...v.grades.values()]
				.sort((a, b) => a.orden - b.orden || a.grado.localeCompare(b.grado, 'es'))
				.map((g) => ({
					gradoId: g.gradoId,
					grado: g.grado,
					sections: [...g.sections].sort((a, b) => a.seccion.localeCompare(b.seccion, 'es')),
				})),
		}))
		.sort((a, b) => a.sede.localeCompare(b.sede, 'es'));
}

/** Texto del botón: «Todos los salones» o «Grado Sección · Sede» (la sede solo si hay varias). */
export function salonLabel(salones: readonly SalonListDto[], salonId: number | null): string {
	if (salonId === null) return 'Todos los salones';
	const s = salones.find((x) => x.salonId === salonId);
	if (!s) return 'Todos los salones';
	const multiSede = listSedes(salones).length > 1;
	const multiYear = listYears(salones).length > 1;
	return `${s.grado} ${s.seccion}${multiSede ? ` · ${s.sede}` : ''}${multiYear ? ` · ${s.anio}` : ''}`;
}
