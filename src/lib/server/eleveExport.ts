/**
 * Export des élèves d'une année scolaire (toutes classes ou une seule).
 *
 * Les colonnes produites sont exactement celles du modèle d'import : un
 * fichier exporté peut être corrigé puis réimporté sans adaptation.
 */

import { prisma } from './prisma';
import { COLONNES, type ChampImport } from './eleveImport';
import { ecrireCsv, ecrireXlsx } from './tableur';
import { formatClasseNom } from '$lib/utils';

export type FormatExport = 'xlsx' | 'csv';

export type EleveExporte = {
	personne: {
		name: string;
		lastname: string;
		phone: string;
		email: string;
		domicile: string | null;
		fokontany: string | null;
		commune: string | null;
	};
	eleve: {
		im: string | null;
		sexe: string | null;
		dateNaissance: Date;
		lieuNaissance: string | null;
		communeNaissance: string | null;
		regionNaissance: string | null;
		provinceNaissance: string | null;
		regionResidence: string | null;
		provinceResidence: string | null;
		cin: string | null;
		nomPere: string | null;
		prenomPere: string | null;
		telephonePere: string | null;
		nomMere: string | null;
		prenomMere: string | null;
		telephoneMere: string | null;
		nomTuteur: string | null;
		prenomTuteur: string | null;
		telephoneTuteur: string | null;
		situation: string;
		redoublant: boolean;
	};
	classe: { id: string; niveau: number; nom: string | null } | null;
};

export type DonneesExport = {
	entetes: string[];
	lignes: (string | number | null)[][];
	libelleClasse: string;
	nombre: number;
};

function dateIso(date: Date | null | undefined): string {
	if (!date) return '';
	return date.toISOString().slice(0, 10);
}

function valeurChamp(eleve: EleveExporte, champ: ChampImport): string {
	const { personne, eleve: e } = eleve;
	switch (champ) {
		case 'im':
			return e.im ?? '';
		case 'nom':
			return personne.name;
		case 'prenom':
			return personne.lastname;
		case 'dateNaissance':
			return dateIso(e.dateNaissance);
		case 'lieuNaissance':
			return e.lieuNaissance ?? '';
		case 'communeNaissance':
			return e.communeNaissance ?? '';
		case 'regionNaissance':
			return e.regionNaissance ?? '';
		case 'provinceNaissance':
			return e.provinceNaissance ?? '';
		case 'sexe':
			return e.sexe ?? '';
		case 'classe':
			return eleve.classe ? formatClasseNom(eleve.classe.niveau, eleve.classe.nom) : '';
		case 'telephone':
			return personne.phone ?? '';
		case 'email':
			return personne.email ?? '';
		case 'domicile':
			return personne.domicile ?? '';
		case 'fokontany':
			return personne.fokontany ?? '';
		case 'commune':
			return personne.commune ?? '';
		case 'regionResidence':
			return e.regionResidence ?? '';
		case 'provinceResidence':
			return e.provinceResidence ?? '';
		case 'cin':
			return e.cin ?? '';
		case 'nomPere':
			return e.nomPere ?? '';
		case 'prenomPere':
			return e.prenomPere ?? '';
		case 'telephonePere':
			return e.telephonePere ?? '';
		case 'nomMere':
			return e.nomMere ?? '';
		case 'prenomMere':
			return e.prenomMere ?? '';
		case 'telephoneMere':
			return e.telephoneMere ?? '';
		case 'nomTuteur':
			return e.nomTuteur ?? '';
		case 'prenomTuteur':
			return e.prenomTuteur ?? '';
		case 'telephoneTuteur':
			return e.telephoneTuteur ?? '';
		case 'situation':
			return e.situation ?? '';
		case 'redoublant':
			return e.redoublant ? 'oui' : 'non';
	}
}

export async function chargerElevesExport(options: {
	anneeId: string;
	classeId?: string | null;
}): Promise<DonneesExport> {
	const inscriptions = await prisma.inscription.findMany({
		where: {
			anneeId: options.anneeId,
			...(options.classeId ? { classeId: options.classeId } : {})
		},
		include: {
			eleve: { include: { personne: true } },
			classe: { select: { id: true, niveau: true, nom: true } }
		},
		orderBy: [{ classe: { niveau: 'asc' } }, { eleve: { personne: { name: 'asc' } } }]
	});

	const eleves: EleveExporte[] = inscriptions.map((i) => ({
		personne: i.eleve.personne,
		eleve: i.eleve,
		classe: i.classe
	}));

	const classe = inscriptions.find((i) => i.classe)?.classe ?? null;
	const libelleClasse = classe
		? formatClasseNom(classe.niveau, classe.nom)
		: options.classeId
			? 'Classe'
			: 'Toutes les classes';

	return {
		entetes: COLONNES.map((c) => c.entete),
		lignes: eleves.map((e) => COLONNES.map((c) => valeurChamp(e, c.champ))),
		libelleClasse,
		nombre: eleves.length
	};
}

/** Nom de fichier sûr, sans accents ni caractères interdits. */
export function nomFichierExport(libelle: string, annee: string, format: FormatExport): string {
	const nettoye = libelle
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[^a-zA-Z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.toLowerCase();
	const suffixeAnnee = annee.replace(/[^a-zA-Z0-9]+/g, '-');
	return `eleves-${nettoye || 'liste'}-${suffixeAnnee}.${format}`;
}

export function construireFichier(donnees: DonneesExport, format: FormatExport): Buffer {
	if (format === 'csv') {
		// BOM UTF-8 pour qu'Excel affiche correctement les accents.
		const contenu = '\uFEFF' + ecrireCsv(donnees.entetes, donnees.lignes);
		return Buffer.from(contenu, 'utf8');
	}
	return ecrireXlsx(donnees.entetes, donnees.lignes);
}
