import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getActiveAnneeScolaire, getClasses } from '$lib/server/prisma';
import {
	chargerExport,
	construireFichier,
	nomFichierExport,
	trouverExport,
	type ExportId,
	type FormatExport
} from '$lib/server/exportData';
import { logActivity } from '$lib/server/activity';
import { formatClasseNom } from '$lib/utils';

/**
 * Export Excel / CSV de toutes les données exportables.
 *
 * `GET /donnees/export?type=<id>&format=xlsx|csv&classe=<id>`
 * Le paramètre `classe` n'est pris en compte que pour les exports qui le
 * supportent (élèves, notes, absences, emplois du temps…).
 */
export const GET: RequestHandler = async ({ url, locals }) => {
	if (!locals.user) error(401, 'Non autorisé');

	const type = url.searchParams.get('type') || '';
	const definition = trouverExport(type);
	if (!definition) error(400, 'Type d’export inconnu');

	const format: FormatExport = url.searchParams.get('format') === 'csv' ? 'csv' : 'xlsx';
	const classeDemandee = url.searchParams.get('classe') || null;

	const annee = await getActiveAnneeScolaire();
	if (!annee) error(400, "Aucune année scolaire n'est sélectionnée");

	let classeId: string | null = null;
	let libelleClasse: string | null = null;
	if (classeDemandee && definition.parClasse) {
		const classes = await getClasses(annee.id);
		const classe = classes.find((c) => c.id === classeDemandee);
		if (!classe) error(404, 'Classe introuvable pour cette année scolaire');
		classeId = classe.id;
		libelleClasse = formatClasseNom(classe.niveau, classe.nom);
	}

	const donnees = await chargerExport(definition.id as ExportId, {
		anneeId: annee.id,
		classeId
	});
	const fichier = construireFichier(donnees, format, definition.titre);
	const nom = nomFichierExport(definition.id as ExportId, libelleClasse, annee.nom, format);

	logActivity(
		locals.user,
		'export_donnees',
		`Export ${definition.titre}${libelleClasse ? ` — ${libelleClasse}` : ''} (${donnees.nombre} ligne(s), ${format.toUpperCase()})`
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
