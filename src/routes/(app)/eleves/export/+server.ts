import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getActiveAnneeScolaire } from '$lib/server/prisma';
import {
	chargerElevesExport,
	construireFichier,
	nomFichierExport,
	type FormatExport
} from '$lib/server/eleveExport';
import { logActivity } from '$lib/server/activity';

/**
 * Export des élèves au format tableur.
 *
 * `GET /eleves/export?format=xlsx|csv&classe=<id>`
 * Sans `classe`, l'export couvre toutes les classes de l'année active.
 */
export const GET: RequestHandler = async ({ url, locals }) => {
	if (!locals.user) error(401, 'Non autorisé');

	const formatParam = (url.searchParams.get('format') || 'xlsx').toLowerCase();
	const format: FormatExport = formatParam === 'csv' ? 'csv' : 'xlsx';
	const classeId = url.searchParams.get('classe') || null;

	const annee = await getActiveAnneeScolaire();
	if (!annee) error(400, "Aucune année scolaire n'est sélectionnée");

	const donnees = await chargerElevesExport({ anneeId: annee.id, classeId });
	const fichier = construireFichier(donnees, format);
	const nom = nomFichierExport(donnees.libelleClasse, annee.nom, format);

	logActivity(
		locals.user,
		'export_eleves',
		`Export de ${donnees.nombre} élève(s) — ${donnees.libelleClasse} (${format.toUpperCase()})`
	).catch(() => {});

	return new Response(new Uint8Array(fichier), {
		headers: {
			'Content-Type':
				format === 'csv'
					? 'text/csv; charset=utf-8'
					: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
			'Content-Disposition': `attachment; filename="${nom}"; filename*=UTF-8''${encodeURIComponent(nom)}`,
			'Cache-Control': 'no-store'
		}
	});
};
