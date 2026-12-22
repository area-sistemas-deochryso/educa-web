// #region Imports
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AttendanceSignalRService } from './attendance-signalr.service';
// #endregion

// #region Mock setup
interface MockHub {
	state: number;
	start: ReturnType<typeof vi.fn>;
	stop: ReturnType<typeof vi.fn>;
	on: ReturnType<typeof vi.fn>;
	off: ReturnType<typeof vi.fn>;
	onclose: ReturnType<typeof vi.fn>;
	onreconnecting: ReturnType<typeof vi.fn>;
	onreconnected: ReturnType<typeof vi.fn>;
}

let mockConn: MockHub;
let builds = 0;

vi.mock('@microsoft/signalr', () => {
	class FakeHubConnectionBuilder {
		withUrl() { return this; }
		withAutomaticReconnect() { return this; }
		build() { builds++; return mockConn; }
	}
	return {
		HubConnectionBuilder: FakeHubConnectionBuilder,
		HubConnectionState: { Disconnected: 0, Connecting: 1, Connected: 2, Disconnecting: 3, Reconnecting: 4 },
		HttpTransportType: { LongPolling: 4 },
	};
});
// #endregion

describe('AttendanceSignalRService', () => {
	let service: AttendanceSignalRService;

	beforeEach(() => {
		builds = 0;
		mockConn = {
			state: 0,
			start: vi.fn(),
			stop: vi.fn().mockResolvedValue(undefined),
			on: vi.fn(),
			off: vi.fn(),
			onclose: vi.fn(),
			onreconnecting: vi.fn(),
			onreconnected: vi.fn(),
		};
		TestBed.configureTestingModule({ providers: [AttendanceSignalRService] });
		service = TestBed.inject(AttendanceSignalRService);
	});

	it('shares one in-flight connect between concurrent callers (no orphan connection)', async () => {
		let release!: () => void;
		mockConn.start.mockImplementation(
			() =>
				new Promise<void>((resolve) => {
					release = () => {
						mockConn.state = 2;
						resolve();
					};
				}),
		);

		const first = service.connect();
		const second = service.connect();
		release();
		await Promise.all([first, second]);

		expect(builds).toBe(1);
		expect(mockConn.start).toHaveBeenCalledOnce();
	});
});
