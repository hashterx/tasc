/**
 * Import d'enseignants depuis un tableur (CSV / XLSX).
 *
 * Chaque ligne crée (ou met à jour par email) un Personne puis un Professeur
 * lié. Les matières sont séparées par des virgules dans la colonne "Matières".
 */

import { prisma } from './prisma';
import type { FeuilleTableur } from './tableur';
import { normaliserTexte } from './eleveImport';

export type ChampImportEnseignant =
	| 'nom'
	| 'prenom'
	| 'email'
	| 'telephone'
	| 'domicile'
	| 'fokontany'
	| 'commune'
	| 'matieres';

type DefinitionColonne = {
	champ: ChampImportEnseignant;
	entete: string;
	exemple: string;
	obligatoire?: boolean;
	synonymes: string[];
};

export const COLONNES_ENSEIGNANT: DefinitionColonne[] = [
	{
		champ: 'nom',
		entete: 'Nom',
		exemple: 'RAKOTO',
		obligatoire: true,
		synonymes: ['nom', 'noms', 'nom de famille']
	},
	{
		champ: 'prenom',
		entete: 'Prenom(s)',
		exemple: 'Jean',
		obligatoire: true,
		synonymes: ['prenom', 'prenoms', 'prenom enseignant']
	},
	{
		champ: 'email',
		entete: 'Email',
		exemple: 'jean.rakoto@example.com',
		obligatoire: true,
		synonymes: ['email', 'mail', 'courriel', 'adresse email']
	},
	{
		champ: 'telephone',
		entete: 'Telephone',
		exemple: '0341234567',
		synonymes: ['telephone', 'tel', 'mobile', 'contact']
	},
	{
		champ: 'domicile',
		entete: 'Domicile',
		exemple: 'Lot II M 12 Bis',
		synonymes: ['domicile', 'adresse', 'adresse complete']
	},
	{
		champ: 'fokontany',
		entete: 'Fokontany',
		exemple: 'Ambohipo',
		synonymes: ['fokontany', 'fkt']
	},
	{
		champ: 'commune',
		entete: 'Commune',
		exemple: 'Antananarivo',
		synonymes: ['commune', 'ville']
	},
	{
		champ: 'matieres',
		entete: 'Matieres',
		exemple: 'Mathématiques, Physique',
		synonymes: ['matieres', 'matiere', 'disciplines', 'enseigne']
	}
];

export const ENTETES_MODELE_ENSEIGNANT = COLONNES_ENSEIGNANT.map((c) => c.entete);
export const LIGNE_EXEMPLE_ENSEIGNANT = COLONNES_ENSEIGNANT.map((c) => c.exemple);

const SYNONYMES = new Map<string, ChampImportEnseignant>();
for (const colonne of COLONNES_ENSEIGNANT) {
	SYNONYMES.set(normaliserTexte(colonne.entete), colonne.champ);
	for (const synonyme of colonne.synonymes) {
		const cle = normaliserTexte(synonyme);
		if (!SYNONYMES.has(cle)) SYNONYMES.set(cle, colonne.champ);
	}
}

export function analyserEntetesEnseignant(entetes: string[]): {
	index: Partial<Record<ChampImportEnseignant, number>>;
	inconnues: string[];
	manquantes: string[];
} {
	const index: Partial<Record<ChampImportEnseignant, number>> = {};
	const inconnues: string[] = [];

	entetes.forEach((entete, position) => {
		const brut = (entete ?? '').trim();
		if (!brut) return;
		const cle = normaliserTexte(brut);
		if (!cle) return;
		const champ = SYNONYMES.get(cle);
		if (champ) {
			if (index[champ] === undefined) index[champ] = position;
			return;
		}
		inconnues.push(brut);
	});

	const manquantes = COLONNES_ENSEIGNANT.filter(
		(c) => c.obligatoire && index[c.champ] === undefined
	).map((c) => c.entete);
	return { index, inconnues, manquantes };
}

function lire(cellules: string[], position: number | undefined): string {
	if (position === undefined) return '';
	return (cellules[position] ?? '').trim();
}

export type LignePrepareeEnseignant = {
	ligne: number;
	nom: string;
	prenom: string;
	email: string;
	telephone: string;
	domicile: string;
	fokontany: string;
	commune: string;
	matieres: string[];
	erreurs: string[];
};

export function preparerLignesEnseignant(tableur: {
	entetes: string[];
	lignes: string[][];
}): LignePrepareeEnseignant[] {
	const { index } = analyserEntetesEnseignant(tableur.entetes);
	const resultat: LignePrepareeEnseignant[] = [];

	tableur.lignes.forEach((cellules, position) => {
		const numero = position + 2;
		const erreurs: string[] = [];

		const nom = lire(cellules, index.nom);
		const prenom = lire(cellules, index.prenom);
		const email = lire(cellules, index.email);
		const telephone = lire(cellules, index.telephone);
		const domicile = lire(cellules, index.domicile);
		const fokontany = lire(cellules, index.fokontany);
		const commune = lire(cellules, index.commune);
		const matieresBrutes = lire(cellules, index.matieres);

		if (!nom) erreurs.push('Nom manquant');
		if (!prenom) erreurs.push('Prénom manquant');
		if (!email) erreurs.push('Email manquant');
		else if (!/^[\w.+-]+@[\w.-]+\.\w+$/.test(email)) erreurs.push(`Email invalide : ${email}`);

		const matieres = matieresBrutes
			.split(',')
			.map((m) => m.trim())
			.filter(Boolean);

		resultat.push({
			ligne: numero,
			nom,
			prenom,
			email,
			telephone,
			domicile,
			fokontany,
			commune,
			matieres,
			erreurs
		});
	});

	return resultat;
}

export type ResumeImportEnseignant = {
	total: number;
	crees: number;
	misAJour: number;
	rejetes: number;
	erreurs: { ligne: number; nom: string; messages: string[] }[];
	dureeMs: number;
};

export async function importerEnseignants(
	lignes: LignePrepareeEnseignant[],
	mode: 'ignorer' | 'mettre-a-jour' = 'ignorer'
): Promise<ResumeImportEnseignant> {
	const debut = Date.now();
	const resume: ResumeImportEnseignant = {
		total: lignes.length,
		crees: 0,
		misAJour: 0,
		rejetes: 0,
		erreurs: [],
		dureeMs: 0
	};

	const emailsExistants = new Set<string>();
	const personnes = await prisma.personne.findMany({ select: { email: true } });
	for (const p of personnes) emailsExistants.add(p.email.toLowerCase());

	for (const ligne of lignes) {
		if (ligne.erreurs.length > 0) {
			resume.rejetes++;
			resume.erreurs.push({
				ligne: ligne.ligne,
				nom: `${ligne.nom} ${ligne.prenom}`,
				messages: ligne.erreurs
			});
			continue;
		}

		const emailCle = ligne.email.toLowerCase();
		const existant = emailsExistants.has(emailCle)
			? await prisma.personne.findUnique({ where: { email: ligne.email } })
			: null;

		if (existant && mode === 'ignorer') {
			resume.rejetes++;
			resume.erreurs.push({
				ligne: ligne.ligne,
				nom: `${ligne.nom} ${ligne.prenom}`,
				messages: [`Email ${ligne.email} déjà existant`]
			});
			continue;
		}

		try {
			if (existant) {
				await prisma.personne.update({
					where: { id: existant.id },
					data: {
						name: ligne.nom,
						lastname: ligne.prenom,
						...(ligne.telephone ? { phone: ligne.telephone } : {}),
						...(ligne.domicile ? { domicile: ligne.domicile } : {}),
						...(ligne.fokontany ? { fokontany: ligne.fokontany } : {}),
						...(ligne.commune ? { commune: ligne.commune } : {})
					}
				});
				const prof = await prisma.professeur.findUnique({ where: { personneId: existant.id } });
				if (prof) {
					await prisma.professeur.update({
						where: { id: prof.id },
						data: { matiere: ligne.matieres }
					});
				} else {
					await prisma.professeur.create({
						data: { personneId: existant.id, matiere: ligne.matieres }
					});
				}
				resume.misAJour++;
			} else {
				const personne = await prisma.personne.create({
					data: {
						name: ligne.nom,
						lastname: ligne.prenom,
						email: ligne.email,
						phone: ligne.telephone,
						domicile: ligne.domicile,
						fokontany: ligne.fokontany,
						commune: ligne.commune
					}
				});
				await prisma.professeur.create({
					data: { personneId: personne.id, matiere: ligne.matieres }
				});
				emailsExistants.add(emailCle);
				resume.crees++;
			}
		} catch (e: unknown) {
			resume.rejetes++;
			resume.erreurs.push({
				ligne: ligne.ligne,
				nom: `${ligne.nom} ${ligne.prenom}`,
				messages: [e instanceof Error ? e.message : 'Erreur inconnue']
			});
		}
	}

	resume.dureeMs = Date.now() - debut;
	return resume;
}
