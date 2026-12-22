import { describe, expect, it } from 'vitest';
import { sanitizeEmailPreviewHtml } from './email-preview-html';

describe('sanitizeEmailPreviewHtml', () => {
	it('quita el src de imágenes remotas y conserva las de datos', () => {
		const out = sanitizeEmailPreviewHtml('<img src="https://track.example/p.gif"><img src="//x.example/a.png"><img src="data:image/png;base64,AAA">');
		expect(out).not.toContain('track.example');
		expect(out).not.toContain('x.example');
		expect(out).toContain('data:image/png');
	});

	it('fuerza rel noopener noreferrer en los enlaces', () => {
		const out = sanitizeEmailPreviewHtml('<a href="https://a.example">x</a>');
		expect(out).toContain('rel="noopener noreferrer"');
	});
});
