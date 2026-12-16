import type { PageServerLoad, Actions } from './$types';
import { fail } from '@sveltejs/kit';
import { getActiveAnneeScolaire, getClasses } from '$lib/server/prisma';
import { EXTENSIONS_ACCEPTEES, lireClasseur } from '$lib/server/tableur';
import {
	COLONNES,
	TAILLE_MAX_FICHIER,
	VALEURS_PAR_DEFAUT,
	importerEleves,
	type ModeDoublon
} from '$lib/server/eleveImport';
import { logActivity } from '$lib/server/activity';
import { broadcastRealtime } from '$lib/server/realtime';
import { formatClasseNom } from '$lib/utils';

export const load: PageServerLoad = async () => {
	const annee = await getActiveAnneeScolaire();
	const classes = annee ? await getClasses(annee.id) : [];

	return {
		annee: annee ? { id: annee.id, nom: annee.nom } : null,
		classes: classes
			.map((c) => ({ id: c.id, nom: formatClasseNom(c.niveau, c.nom) }))
			.sort((a, b) => a.nom.localeCompare(b.nom, 'fr')),
		colonnes: COLONNES.map((c) => ({
			entete: c.entete,
			exemple: c.exemple,
			obligatoire: Boolean(c.obligatoire),
			synonymes: c.synonymes.slice(0, 3)
		})),
		defauts: VALEURS_PAR_DEFAUT,
		tailleMax: TAILLE_MAX_FICHIER,
		extensions: EXTENSIONS_ACCEPTEES
	};
};

export const actions: Actions = {
	importer: async ({ request, locals }) => {
		const data = await request.formData();
		const fichier = data.get('fichier');

		if (!(fichier instanceof File) || fichier.size === 0) {
			return fail(400, { error: 'Choisissez un fichier Excel (.xlsx) ou CSV.' });
		}
		if (fichier.size > TAILLE_MAX_FICHIER) {
			return fail(400, {
				error: `Fichier trop volumineux (${(fichier.size / 1024 / 1024).toFixed(1)} Mo). Limite : ${TAILLE_MAX_FICHIER / 1024 / 1024} Mo.`
			});
		}

		const annee = await getActiveAnneeScolaire();
		if (!annee) {
			return fail(400, { error: "Aucune année scolaire n'est sélectionnée." });
		}

		const classeBrute = String(data.get('classe') ?? 'auto');
		const classes = await getClasses(annee.id);
		const classeIdForcee =
			classeBrute !== 'auto' && classes.some((c) => c.id === classeBrute) ? classeBrute : null;

		const modeDoublon: ModeDoublon =
			data.get('doublons') === 'mettre-a-jour' ? 'mettre-a-jour' : 'ignorer';
		const simulation = data.get('simulation') === '1';
		const creerClasses = data.get('creerClasses') !== '0';

		let feuilles;
		try {
			const contenu = Buffer.from(await fichier.arrayBuffer());
			feuilles = lireClasseur(fichier.name, contenu);
		} catch (e) {
			return fail(400, {
				error: e instanceof Error ? e.message : 'Fichier illisible.'
			});
		}

		if (feuilles.length === 0 || feuilles.every((f) => f.tableur.lignes.length === 0)) {
			return fail(400, { error: 'Le fichier ne contient aucune ligne de données.' });
		}

		const resume = await importerEleves(feuilles, {
			anneeId: annee.id,
			classes: classes.map((c) => ({ id: c.id, niveau: c.niveau, nom: c.nom })),
			classeIdForcee,
			modeDoublon,
			creerClasses,
			simulation
		});

		if (!simulation && resume.crees > 0) {
			broadcastRealtime({ entity: 'eleve', action: 'create', id: 'import' });
			logActivity(
				locals.user,
				'import_eleves',
				`Import de ${resume.crees} élève(s) depuis ${fichier.name}`
			).catch(() => {});
		}

		return {
			ok: true,
			simulation,
			nomFichier: fichier.name,
			resume
		};
	}
};
