import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getActiveAnneeScolaire, getClasses } from '$lib/server/prisma';
import {
	chargerClasseurComplet,
	chargerExport,
	construireClasseurComplet,
	construireFichier,
	nomFichierComplet,
	nomFichierExport,
	trouverExport,
	type FormatExport
} from '$lib/server/exportData';
import { logActivity } from '$lib/server/activity';
import { formatClasseNom } from '$lib/utils';

const TYPE_EXCEL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function reponseFichier(fichier: Buffer, nom: string, format: FormatExport): Response {
	return new Response(new Uint8Array(fichier), {
		headers: {
			'Content-Type': format === 'csv' ? 'text/csv; charset=utf-8' : TYPE_EXCEL,
			'Content-Disposition': `attachment; filename="${nom}"; filename*=UTF-8''${encodeURIComponent(nom)}`,
			'Cache-Control': 'no-store'
		}
	});
}

/**
 * Export Excel / CSV de toutes les données exportables.
 *
 * `GET /donnees/export?type=<id>&format=xlsx|csv&classe=<id>`
 * `type=tout` produit un classeur Excel avec une feuille par export.
 * Le paramètre `classe` n'est pris en compte que pour les exports qui le
 * supportent (élèves, notes, absences, emplois du temps…).
 */
export const GET: RequestHandler = async ({ url, locals }) => {
	if (!locals.user) error(401, 'Non autorisé');

	const type = url.searchParams.get('type') || '';
	const format: FormatExport = url.searchParams.get('format') === 'csv' ? 'csv' : 'xlsx';
	const classeDemandee = url.searchParams.get('classe') || null;

	const annee = await getActiveAnneeScolaire();
	if (!annee) error(400, "Aucune année scolaire n'est sélectionnée");

	const resoudreClasse = async (parClasse: boolean) => {
		if (!classeDemandee || !parClasse) return { classeId: null, libelleClasse: null };
		const classes = await getClasses(annee.id);
		const classe = classes.find((c) => c.id === classeDemandee);
		if (!classe) error(404, 'Classe introuvable pour cette année scolaire');
		return {
			classeId: classe.id,
			libelleClasse: formatClasseNom(classe.niveau, classe.nom)
		};
	};

	if (type === 'tout') {
		if (format === 'csv') error(400, "L'export complet est disponible uniquement en Excel");
		const { classeId, libelleClasse } = await resoudreClasse(true);
		const feuilles = await chargerClasseurComplet({ anneeId: annee.id, classeId });
		const fichier = construireClasseurComplet(feuilles);
		const nom = nomFichierComplet(libelleClasse, annee.nom);

		logActivity(
			locals.user,
			'export_donnees',
			`Export complet Excel${libelleClasse ? ` — ${libelleClasse}` : ''} (${feuilles.length} feuilles)`
		).catch(() => {});

		return reponseFichier(fichier, nom, 'xlsx');
	}

	const definition = trouverExport(type);
	if (!definition) error(400, 'Type d’export inconnu');

	const { classeId, libelleClasse } = await resoudreClasse(definition.parClasse);
	const donnees = await chargerExport(definition.id, { anneeId: annee.id, classeId });
	const fichier = construireFichier(donnees, format, definition.titre);
	const nom = nomFichierExport(definition.id, libelleClasse, annee.nom, format);

	logActivity(
		locals.user,
		'export_donnees',
		`Export ${definition.titre}${libelleClasse ? ` — ${libelleClasse}` : ''} (${donnees.nombre} ligne(s), ${format.toUpperCase()})`
	).catch(() => {});

	return reponseFichier(fichier, nom, format);
};
