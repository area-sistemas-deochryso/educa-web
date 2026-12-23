import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { UnusedIndexDto } from '../../models/diagnostico-db.models';
import { UnusedIndexesTableComponent } from './unused-indexes-table.component';

const NORMAL: UnusedIndexDto = {
	tableName: 'EmailOutbox',
	indexName: 'IX_EmailOutbox_BounceSource',
	totalWrites: 650,
	totalReads: 0,
	enforcesUniqueness: false,
	sizeMb: 0.4,
};

const UNIQUE: UnusedIndexDto = {
	tableName: 'EmailOutbox',
	indexName: 'UX_EmailOutbox_DedupDiario',
	totalWrites: 8083,
	totalReads: 0,
	enforcesUniqueness: true,
	sizeMb: 1.2,
};

describe('UnusedIndexesTableComponent', () => {
	let fixture: ComponentFixture<UnusedIndexesTableComponent>;

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [UnusedIndexesTableComponent] });
		fixture = TestBed.createComponent(UnusedIndexesTableComponent);
	});

	it('marca como "Único" los índices que protegen una regla, para que nadie los borre por no leerse', () => {
		fixture.componentRef.setInput('indexes', [NORMAL, UNIQUE]);
		fixture.detectChanges();

		const tags = (fixture.nativeElement as HTMLElement).querySelectorAll('.tag-unique');
		expect(tags).toHaveLength(1);
		expect(tags[0].closest('tr')?.textContent).toContain('UX_EmailOutbox_DedupDiario');
	});

	it('sin la marca de unicidad (BE aún sin desplegar) no muestra ninguna etiqueta', () => {
		fixture.componentRef.setInput('indexes', [{ ...UNIQUE, enforcesUniqueness: undefined }]);
		fixture.detectChanges();

		expect((fixture.nativeElement as HTMLElement).querySelectorAll('.tag-unique')).toHaveLength(0);
	});
});
