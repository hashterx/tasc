import type { PageServerLoad } from './$types';
import { getActiveAnneeScolaire, getClasses } from '$lib/server/prisma';
import { EXPORTS } from '$lib/server/exportData';
import { formatClasseNom } from '$lib/utils';

export const load: PageServerLoad = async () => {
	const annee = await getActiveAnneeScolaire();
	const classes = annee ? await getClasses(annee.id) : [];

	return {
		annee: annee ? { id: annee.id, nom: annee.nom } : null,
		classes: classes
			.map((c) => ({ id: c.id, nom: formatClasseNom(c.niveau, c.nom) }))
			.sort((a, b) => a.nom.localeCompare(b.nom, 'fr')),
		exports: EXPORTS
	};
};
