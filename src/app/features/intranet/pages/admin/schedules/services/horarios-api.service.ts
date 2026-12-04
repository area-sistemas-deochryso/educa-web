import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';

import { environment } from '@config/environment';
import { type ImportarHorarioItem, type ImportarHorariosResult } from '../helpers/horario-import.config';
import {
  type DiaSemana,
  type EstudianteHorarioDto,
  HorarioAsignarEstudiantesDto,
  type HorarioAsignarEstudiantesSalonDto,
  type HorarioAsignarEstudiantesSalonResultadoDto,
  HorarioAsignarProfesorDto,
  HorarioCreateDto,
  HorarioDetalleResponseDto,
  HorarioResponseDto,
  HorariosEstadisticas,
  HorarioUpdateDto,
} from '../models/horario.interface';
import { type ProfesorListDto } from '../models/profesor.interface';

@Injectable({ providedIn: 'root' })
export class SchedulesApiService {
  private readonly apiUrl = `${environment.apiUrl}/api/horario`;
  private http = inject(HttpClient);

  // #region CRUD Básico

  /**
   * Lista horarios. `incluirInactivos` trae también los archivados (INV-D03) para poder
   * restaurarlos; el BE exige HORARIOS_MANAGE para ese opt-in (403 si falta).
   */
  getAll(options: { incluirInactivos?: boolean } = {}): Observable<HorarioResponseDto[]> {
    const params = options.incluirInactivos ? { incluirInactivos: true } : undefined;
    return this.http.get<HorarioResponseDto[]>(`${this.apiUrl}`, { params });
  }

  getById(id: number): Observable<HorarioDetalleResponseDto | null> {
    return this.http.get<HorarioDetalleResponseDto>(`${this.apiUrl}/${id}`);
  }

  create(data: HorarioCreateDto): Observable<HorarioDetalleResponseDto> {
    return this.http.post<HorarioDetalleResponseDto>(`${this.apiUrl}`, data);
  }

  update(id: number, data: HorarioUpdateDto): Observable<HorarioDetalleResponseDto> {
    return this.http.put<HorarioDetalleResponseDto>(`${this.apiUrl}/${id}`, data);
  }

  toggleEstado(id: number): Observable<boolean> {
    return this.http.put<boolean>(`${this.apiUrl}/${id}/toggle-estado`, {});
  }

  // #endregion
  // #region Consultas Especializadas

  getBySalon(salonId: number): Observable<HorarioResponseDto[]> {
    return this.http.get<HorarioResponseDto[]>(`${this.apiUrl}/salon/${salonId}`);
  }

  getByProfesor(profesorId: number): Observable<HorarioResponseDto[]> {
    return this.http.get<HorarioResponseDto[]>(`${this.apiUrl}/profesor/${profesorId}`);
  }

  getByDiaSemana(diaSemana: DiaSemana): Observable<HorarioResponseDto[]> {
    return this.http.get<HorarioResponseDto[]>(`${this.apiUrl}/dia/${diaSemana}`);
  }

  /**
   * Profesores candidatos para asignar a este horario: ya filtrados server-side
   * por modo de asignación (INV-AS01/AS02) y por conflicto de horario (INV-C06).
   * En modo por curso incluye a los no habilitados (`habilitadoParaCurso: false`): asignarlos los habilita.
   */
  getProfesoresCandidatos(horarioId: number): Observable<ProfesorListDto[]> {
    return this.http.get<ProfesorListDto[]>(`${this.apiUrl}/${horarioId}/profesores-candidatos`, {
      params: { incluirNoHabilitados: true },
    });
  }

  getEstudiantesDisponibles(horarioId: number): Observable<EstudianteHorarioDto[]> {
    return this.http.get<EstudianteHorarioDto[]>(`${this.apiUrl}/${horarioId}/estudiantes-disponibles`);
  }

  // #endregion
  // #region Asignaciones

  asignarProfesor(data: HorarioAsignarProfesorDto): Observable<boolean> {
    return this.http.post<boolean>(`${this.apiUrl}/asignar-profesor`, data);
  }

  asignarEstudiantes(data: HorarioAsignarEstudiantesDto): Observable<boolean> {
    return this.http.post<boolean>(`${this.apiUrl}/asignar-estudiantes`, data);
  }

  /** Asigna los estudiantes a todos los horarios activos del salón en una sola operación (brief 1009). */
  asignarEstudiantesATodosLosHorarios(
    salonId: number,
    data: HorarioAsignarEstudiantesSalonDto,
  ): Observable<HorarioAsignarEstudiantesSalonResultadoDto> {
    return this.http.post<HorarioAsignarEstudiantesSalonResultadoDto>(
      `${this.apiUrl}/salon/${salonId}/asignar-estudiantes`,
      data,
    );
  }

  asignarTodosEstudiantes(
    horarioId: number,
    usuarioReg: string
  ): Observable<boolean> {
    return this.http.post<boolean>(
      `${this.apiUrl}/${horarioId}/asignar-todos-estudiantes?usuarioReg=${usuarioReg}`,
      {}
    );
  }

  desasignarProfesor(horarioId: number, usuarioMod: string): Observable<boolean> {
    return this.http.put<boolean>(
      `${this.apiUrl}/${horarioId}/desasignar-profesor?usuarioMod=${usuarioMod}`,
      {}
    );
  }

  desasignarEstudiante(horarioId: number, estudianteId: number): Observable<boolean> {
    return this.http.delete<boolean>(
      `${this.apiUrl}/${horarioId}/estudiante/${estudianteId}`
    );
  }

  // #endregion
  // #region Import

  importarHorarios(items: ImportarHorarioItem[]): Observable<ImportarHorariosResult> {
    return this.http.post<ImportarHorariosResult>(`${this.apiUrl}/importar`, { horarios: items });
  }

  // #endregion
  // #region Estadísticas

  getEstadisticas(): Observable<HorariosEstadisticas | null> {
    // TODO: Implementar endpoint GET /api/horarios/estadisticas en el backend.
    // Actualmente las estadísticas se calculan en frontend a partir de la lista de horarios,
    // lo que funciona pero es ineficiente con paginación (solo cuenta la página actual).
    // Bloqueante para: stats precisas con muchos horarios. Workaround actual: facade calcula desde array local.
    return of(null);
  }
  // #endregion
}
