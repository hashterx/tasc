import type { PageServerLoad, Actions } from './$types';
import { fail } from '@sveltejs/kit';
import { getActiveAnneeScolaire } from '$lib/server/prisma';
import { EXTENSIONS_ACCEPTEES, lireClasseur } from '$lib/server/tableur';
import {
	COLONNES_ENSEIGNANT,
	importerEnseignants,
	preparerLignesEnseignant
} from '$lib/server/enseignantImport';
import type { LignePrepareeEnseignant } from '$lib/server/enseignantImport';
import { logActivity } from '$lib/server/activity';
import { broadcastRealtime } from '$lib/server/realtime';

export const load: PageServerLoad = async () => {
	const annee = await getActiveAnneeScolaire();

	return {
		annee: annee ? { id: annee.id, nom: annee.nom } : null,
		colonnes: COLONNES_ENSEIGNANT.map((c) => ({
			entete: c.entete,
			exemple: c.exemple,
			obligatoire: Boolean(c.obligatoire),
			synonymes: c.synonymes.slice(0, 3)
		})),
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

		const extension = fichier.name.match(/\.[^.]+$/)?.[0]?.toLowerCase() ?? '';
		if (!EXTENSIONS_ACCEPTEES.includes(extension)) {
			return fail(400, {
				error: `Format non pris en charge (${extension || 'inconnu'}). Utilisez : ${EXTENSIONS_ACCEPTEES.join(', ')}`
			});
		}

		const annee = await getActiveAnneeScolaire();
		if (!annee) {
			return fail(400, { error: "Aucune année scolaire n'est sélectionnée." });
		}

		const modeDoublon = data.get('doublons') === 'mettre-a-jour' ? 'mettre-a-jour' : 'ignorer';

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

		let totalLignes = 0;
		const lignesPreparees: LignePrepareeEnseignant[] = [];
		for (const feuille of feuilles) {
			const prepares = preparerLignesEnseignant(feuille.tableur);
			totalLignes += prepares.length;
			lignesPreparees.push(...prepares);
		}

		const resume = await importerEnseignants(lignesPreparees, modeDoublon);

		if (resume.crees > 0) {
			broadcastRealtime({ entity: 'enseignant', action: 'create', id: 'import' });
			logActivity(
				locals.user,
				'import_enseignants',
				`Import de ${resume.crees} enseignant(s) depuis ${fichier.name}`
			).catch(() => {});
		}

		return {
			ok: true,
			nomFichier: fichier.name,
			resume
		};
	}
};
