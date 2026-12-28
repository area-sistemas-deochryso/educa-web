/* eslint-disable max-lines -- Razón: facade thin (passthrough directo a session/preferences/notification storage) consumido como single entry-point por ~30 servicios; cada preferencia nueva agrega 2-3 líneas de passthrough sobre 300. Ya excedía el límite antes de brief 523 (THEME PREFERENCE la empujó de 307 a 317) — partir el facade fragmentaría ese contrato sin ganancia real (mismo criterio documentado en el chat cerrado 195). */
import { Injectable, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { logger } from '@app/core/helpers';
import { QuickAccessLayout } from '@data/models';
import {
	AuthUser,
	ScheduleModalsState,
	NotificationStorageData,
	AttendanceMonthData,
	PermisosStorageData,
} from './storage.models';
import { SessionStorageService } from './session-storage.service';
import {
	ContenidoSemanasLayout,
	CorrelationViewMode,
	ErrorGroupsViewMode,
	PreferencesStorageService,
	ThemePreference,
} from './preferences-storage.service';
import { NotificationStorageService } from './notification-storage.service';

export type { ContenidoSemanasLayout, CorrelationViewMode, ErrorGroupsViewMode, ThemePreference } from './preferences-storage.service';

/**
 * Storage facade for auth, permissions, notifications, and preferences.
 *
 * Coordinates SessionStorageService (auth/permisos), PreferencesStorageService
 * (prefs persistentes), NotificationStorageService/IndexedDB (notifications) y
 * sessionStorage directo (UI efímera).
 */
@Injectable({ providedIn: 'root' })
export class StorageService {
	private session = inject(SessionStorageService);
	private preferences = inject(PreferencesStorageService);
	private notificationStorage = inject(NotificationStorageService);
	private platformId = inject(PLATFORM_ID);

	private get isBrowser(): boolean {
		return isPlatformBrowser(this.platformId);
	}

	// #region AUTH — delega en session
	// [COOKIE_MIGRATION] Token methods disabled — auth token now lives in HttpOnly cookie.
	// Uncomment ONLY if you need to rollback to token-based auth.
	// getToken, setToken, removeToken, hasToken — ver SessionStorageService.

	hasUserInfo(): boolean {
		return this.getUser() !== null;
	}

	getUser(): AuthUser | null {
		return this.session.getUser();
	}

	setUser(user: AuthUser, rememberMe = false): void {
		this.session.setUser(user, rememberMe);
	}

	removeUser(): void {
		this.session.removeUser();
	}

	clearAuth(): void {
		this.session.clearAuth();
	}
	// [COOKIE_MIGRATION] Remember/persistent token methods disabled — sessions managed server-side now.
	// #endregion

	// #region PERMISSIONS — delega en session
	getPermisos(): PermisosStorageData | null {
		return this.session.getPermisos();
	}

	setPermisos(permisos: PermisosStorageData): void {
		this.session.setPermisos(permisos);
	}

	clearPermisos(): void {
		this.session.clearPermisos();
	}
	// #endregion

	// #region NOTIFICATIONS — IndexedDB con fallback síncrono a localStorage

	async getDismissedNotificationsAsync(): Promise<NotificationStorageData | null> {
		const data = await this.notificationStorage.getDismissedNotifications();
		if (data) return data;
		return this._getSyncFallback<NotificationStorageData>('educa_dismissed_notifications');
	}

	async setDismissedNotificationsAsync(data: NotificationStorageData): Promise<void> {
		await this.notificationStorage.setDismissedNotifications(data);
	}

	removeDismissedNotifications(): void {
		this._removeSyncFallback('educa_dismissed_notifications');
		this.notificationStorage.removeDismissedNotifications();
	}

	async getReadNotificationsAsync(): Promise<NotificationStorageData | null> {
		const data = await this.notificationStorage.getReadNotifications();
		if (data) return data;
		return this._getSyncFallback<NotificationStorageData>('educa_read_notifications');
	}

	async setReadNotificationsAsync(data: NotificationStorageData): Promise<void> {
		await this.notificationStorage.setReadNotifications(data);
	}

	removeReadNotifications(): void {
		this._removeSyncFallback('educa_read_notifications');
		this.notificationStorage.removeReadNotifications();
	}

	getLastNotificationCheck(): string | null {
		if (!this.isBrowser) return null;
		return sessionStorage.getItem('educa_last_notif_check');
	}

	setLastNotificationCheck(date: string): void {
		if (!this.isBrowser) return;
		sessionStorage.setItem('educa_last_notif_check', date);
	}

	// #region CHUNK RELOAD — marca efímera para no recargar en bucle (sessionStorage directo)
	/** Instante (ms) del último reload por chunk inexistente; `null` si no hay marca o el storage no responde. */
	getChunkReloadAt(): number | null {
		if (!this.isBrowser) return null;
		try {
			const raw = sessionStorage.getItem('educa_chunk_reload_at');
			return raw === null ? null : Number(raw);
		} catch {
			return null;
		}
	}

	/** `false` si el storage está bloqueado: el caller no debe recargar sin poder registrar el intento. */
	setChunkReloadAt(at: number): boolean {
		if (!this.isBrowser) return false;
		try {
			sessionStorage.setItem('educa_chunk_reload_at', String(at));
			return true;
		} catch {
			return false;
		}
	}
	// #endregion

	clearNotifications(): void {
		this._removeSyncFallback('educa_dismissed_notifications');
		this._removeSyncFallback('educa_read_notifications');
		this.notificationStorage.clearNotifications();
	}
	// #endregion

	// #region SCHEDULE — estado efímero de UI (sessionStorage directo)
	getScheduleModalsState(): ScheduleModalsState {
		if (!this.isBrowser) return {};
		try {
			const raw = sessionStorage.getItem('educa_schedule_modals');
			return raw ? JSON.parse(raw) : {};
		} catch {
			return {};
		}
	}

	setScheduleModalsState(state: ScheduleModalsState): void {
		if (!this.isBrowser) return;
		sessionStorage.setItem('educa_schedule_modals', JSON.stringify(state));
	}

	updateScheduleModalState(
		modal: keyof ScheduleModalsState,
		value: boolean | { visible: boolean; course: string },
	): void {
		const state = this.getScheduleModalsState();
		if (value === false || (typeof value === 'object' && !value.visible)) {
			delete state[modal];
		} else {
			(state as Record<string, unknown>)[modal] = value;
		}
		this.setScheduleModalsState(state);
	}

	clearScheduleModalsState(): void {
		if (!this.isBrowser) return;
		sessionStorage.removeItem('educa_schedule_modals');
	}
	// #endregion

	// #region ATTENDANCE — delega en preferences
	getAttendanceMonth(): AttendanceMonthData | null {
		return this.preferences.getAttendanceMonth();
	}

	setAttendanceMonth(data: AttendanceMonthData): void {
		this.preferences.setAttendanceMonth(data);
	}

	clearAttendanceMonth(): void {
		this.preferences.clearAttendanceMonth();
	}

	getSelectedHijoId(): number | null {
		return this.preferences.getSelectedHijoId();
	}

	setSelectedHijoId(id: number): void {
		this.preferences.setSelectedHijoId(id);
	}

	clearSelectedHijoId(): void {
		this.preferences.clearSelectedHijoId();
	}

	getSelectedSalonId(): number | null {
		return this.preferences.getSelectedSalonId();
	}

	setSelectedSalonId(id: number): void {
		this.preferences.setSelectedSalonId(id);
	}

	clearSelectedSalonId(): void {
		this.preferences.clearSelectedSalonId();
	}

	getSelectedEstudianteId(): number | null {
		return this.preferences.getSelectedEstudianteId();
	}

	setSelectedEstudianteId(id: number): void {
		this.preferences.setSelectedEstudianteId(id);
	}

	clearSelectedEstudianteId(): void {
		this.preferences.clearSelectedEstudianteId();
	}

	getSelectedGradoSeccionDirector(): { grado: string; seccion: string } | null {
		return this.preferences.getSelectedGradoSeccionDirector();
	}

	setSelectedGradoSeccionDirector(gs: { grado: string; seccion: string }): void {
		this.preferences.setSelectedGradoSeccionDirector(gs);
	}

	clearSelectedGradoSeccionDirector(): void {
		this.preferences.clearSelectedGradoSeccionDirector();
	}

	getSelectedEstudianteDirectorId(): number | null {
		return this.preferences.getSelectedEstudianteDirectorId();
	}

	setSelectedEstudianteDirectorId(id: number): void {
		this.preferences.setSelectedEstudianteDirectorId(id);
	}

	clearSelectedEstudianteDirectorId(): void {
		this.preferences.clearSelectedEstudianteDirectorId();
	}

	clearAttendance(): void {
		this.preferences.clearAttendancePreferences();
	}
	// #endregion

	// #region GENERAL UTILITIES
	clearAll(): void {
		this.clearAuth();
		this.clearPermisos();
		this.clearNotifications();
		this.clearScheduleModalsState();
		this.clearAttendance();
	}

	async migrateFromLegacyStorage(): Promise<void> {
		logger.log('[Storage] Checking for legacy data to migrate...');

		const legacyDismissed = this._getSyncFallback<NotificationStorageData>(
			'educa_dismissed_notifications',
		);
		if (legacyDismissed) {
			await this.notificationStorage.setDismissedNotifications(legacyDismissed);
			logger.log('[Storage] Migrated dismissed notifications to IndexedDB');
		}

		const legacyRead = this._getSyncFallback<NotificationStorageData>(
			'educa_read_notifications',
		);
		if (legacyRead) {
			await this.notificationStorage.setReadNotifications(legacyRead);
			logger.log('[Storage] Migrated read notifications to IndexedDB');
		}

		logger.log('[Storage] Migration complete');
	}
	// #endregion

	// #region QUICK ACCESS LAYOUT
	getQuickAccessLayout(): QuickAccessLayout {
		return this.preferences.getQuickAccessLayout();
	}

	setQuickAccessLayout(layout: QuickAccessLayout): void {
		this.preferences.setQuickAccessLayout(layout);
	}
	// #endregion

	// #region AYUDA FAB POSITION (Brief 485)
	getAyudaFabPosition(): { x: number; y: number } | null {
		return this.preferences.getAyudaFabPosition();
	}

	setAyudaFabPosition(position: { x: number; y: number }): void {
		this.preferences.setAyudaFabPosition(position);
	}
	// #endregion

	// #region FAB MENU HIDDEN (fusión Ayuda+Reportar)
	getFabMenuHidden(): boolean {
		return this.preferences.getFabMenuHidden();
	}

	setFabMenuHidden(hidden: boolean): void {
		this.preferences.setFabMenuHidden(hidden);
	}
	// #endregion

	// #region THROTTLE STATUS WIDGET (Plan 22 Chat B)
	getThrottleWidgetAutoRefresh(): boolean {
		return this.preferences.getThrottleWidgetAutoRefresh();
	}

	setThrottleWidgetAutoRefresh(enabled: boolean): void {
		this.preferences.setThrottleWidgetAutoRefresh(enabled);
	}

	getThrottleWidgetCollapsed(): boolean {
		return this.preferences.getThrottleWidgetCollapsed();
	}

	setThrottleWidgetCollapsed(collapsed: boolean): void {
		this.preferences.setThrottleWidgetCollapsed(collapsed);
	}
	// #endregion

	// #region CROSSCHEX SYNC JOB — Plan 24 Chat 3
	/** Lee el jobId del sync CrossChex activo. Se usa para rehidratar tras F5. */
	getCrossChexJobId(): string | null {
		return this.session.getCrossChexJobId();
	}

	/** Persiste el jobId activo o lo borra (pasando `null`). */
	setCrossChexJobId(jobId: string | null): void {
		this.session.setCrossChexJobId(jobId);
	}
	// #endregion

	// #region VIEW AS CONTEXT — P92 F2 / brief 511
	/** Lee el contexto de "ver como" persistido. Se usa para rehidratarlo tras F5. */
	getViewAsContext<T>(): T | null {
		return this.session.getViewAsContext<T>();
	}

	/** Persiste el contexto activo o lo borra (pasando `null`). */
	setViewAsContext<T>(context: T | null): void {
		this.session.setViewAsContext(context);
	}
	// #endregion

	// #region DEFER/FAIL STATUS WIDGET (Plan 22 Chat B / Plan 29 Chat 2.6)
	getDeferFailWidgetAutoRefresh(): boolean {
		return this.preferences.getDeferFailWidgetAutoRefresh();
	}

	setDeferFailWidgetAutoRefresh(enabled: boolean): void {
		this.preferences.setDeferFailWidgetAutoRefresh(enabled);
	}

	getDeferFailWidgetCollapsed(): boolean {
		return this.preferences.getDeferFailWidgetCollapsed();
	}

	setDeferFailWidgetCollapsed(collapsed: boolean): void {
		this.preferences.setDeferFailWidgetCollapsed(collapsed);
	}
	// #endregion

	// #region OVERVIEW STRIP — stats + trend chart (brief 386)
	getOverviewWidgetCollapsed(): boolean {
		return this.preferences.getOverviewWidgetCollapsed();
	}

	setOverviewWidgetCollapsed(collapsed: boolean): void {
		this.preferences.setOverviewWidgetCollapsed(collapsed);
	}
	// #endregion

	// #region RUNTIME HEALTH WIDGET (brief 102)
	getRuntimeHealthWidgetAutoRefresh(): boolean {
		return this.preferences.getRuntimeHealthWidgetAutoRefresh();
	}

	setRuntimeHealthWidgetAutoRefresh(enabled: boolean): void {
		this.preferences.setRuntimeHealthWidgetAutoRefresh(enabled);
	}

	getRuntimeHealthWidgetCollapsed(): boolean {
		return this.preferences.getRuntimeHealthWidgetCollapsed();
	}

	setRuntimeHealthWidgetCollapsed(collapsed: boolean): void {
		this.preferences.setRuntimeHealthWidgetCollapsed(collapsed);
	}
	// #endregion

	// #region ERROR GROUPS VIEW MODE (Plan 34 Chat 5)
	getErrorGroupsViewMode(): ErrorGroupsViewMode {
		return this.preferences.getErrorGroupsViewMode();
	}

	setErrorGroupsViewMode(mode: ErrorGroupsViewMode): void {
		this.preferences.setErrorGroupsViewMode(mode);
	}

	hasErrorGroupsViewModePreference(): boolean {
		return this.preferences.hasErrorGroupsViewModePreference();
	}
	// #endregion

	// #region CONTENIDO SEMANAS LAYOUT
	getContenidoSemanasLayout(): ContenidoSemanasLayout {
		return this.preferences.getContenidoSemanasLayout();
	}

	setContenidoSemanasLayout(layout: ContenidoSemanasLayout): void {
		this.preferences.setContenidoSemanasLayout(layout);
	}
	// #endregion

	// #region THEME PREFERENCE (brief 523)
	getThemePreference(): ThemePreference | null {
		return this.preferences.getThemePreference();
	}

	setThemePreference(theme: ThemePreference): void {
		this.preferences.setThemePreference(theme);
	}

	hasThemePreference(): boolean {
		return this.preferences.hasThemePreference();
	}
	// #endregion

	// #region LOGIN LAST ROLE
	getLoginLastRole(): string | null {
		return this.preferences.getLoginLastRole();
	}

	setLoginLastRole(role: string): void {
		this.preferences.setLoginLastRole(role);
	}
	// #endregion

	// #region CORRELATION HUB VIEW MODE (Plan 41 F1)
	getCorrelationViewMode(): CorrelationViewMode {
		return this.preferences.getCorrelationViewMode();
	}

	setCorrelationViewMode(mode: CorrelationViewMode): void {
		this.preferences.setCorrelationViewMode(mode);
	}
	// #endregion

	// #region CORRELATION HUB AUTO-REFRESH (Plan 41 Chat 11)
	getCorrelationAutoRefresh(): boolean {
		return this.preferences.getCorrelationAutoRefresh();
	}

	setCorrelationAutoRefresh(enabled: boolean): void {
		this.preferences.setCorrelationAutoRefresh(enabled);
	}
	// #endregion

	// #region SYNC FALLBACKS — localStorage cuando IndexedDB no está disponible
	private _getSyncFallback<T>(key: string): T | null {
		try {
			const value = localStorage.getItem(key);
			return value ? JSON.parse(value) : null;
		} catch {
			return null;
		}
	}

	private _removeSyncFallback(key: string): void {
		try {
			localStorage.removeItem(key);
		} catch {
			// Silently ignore — localStorage may be unavailable
		}
	}
	// #endregion
}
