import type { CapabilityAccessLevel } from '@core/services';

export interface AccessFlags {
	read: boolean;
	write: boolean;
	/** ReadWrite: un solo capabilityId, los dos checks se mueven juntos. */
	linked: boolean;
}

export function accessFlags(level: CapabilityAccessLevel | null | undefined): AccessFlags {
	switch (level) {
		case 'Read':
			return { read: true, write: false, linked: false };
		case 'Write':
			return { read: false, write: true, linked: false };
		case 'ReadWrite':
			return { read: true, write: true, linked: true };
		default:
			return { read: false, write: false, linked: false };
	}
}

export function accessLabel(level: CapabilityAccessLevel | null | undefined): string {
	switch (level) {
		case 'Read':
			return 'Solo lectura';
		case 'Write':
			return 'Solo escritura';
		case 'ReadWrite':
			return 'Lectura y escritura';
		default:
			return 'Sin nivel';
	}
}
