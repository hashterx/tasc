import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { ENTETES_MODELE, LIGNE_EXEMPLE } from '$lib/server/eleveImport';
import { ecrireCsv, ecrireXlsx } from '$lib/server/tableur';

/**
 * Modèle de fichier d'import.
 * `GET /eleves/modele?format=xlsx|csv`
 */
export const GET: RequestHandler = async ({ url, locals }) => {
	if (!locals.user) error(401, 'Non autorisé');

	const format = url.searchParams.get('format') === 'csv' ? 'csv' : 'xlsx';
	const nom = `modele-import-eleves.${format}`;

	const corps =
		format === 'csv'
			? Buffer.from('\uFEFF' + ecrireCsv(ENTETES_MODELE, [LIGNE_EXEMPLE]), 'utf8')
			: ecrireXlsx(ENTETES_MODELE, [LIGNE_EXEMPLE], 'Eleves');

	return new Response(new Uint8Array(corps), {
		headers: {
			'Content-Type':
				format === 'csv'
					? 'text/csv; charset=utf-8'
					: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
			'Content-Disposition': `attachment; filename="${nom}"`,
			'Cache-Control': 'no-store'
		}
	});
};
