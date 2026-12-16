/**
 * Import d'élèves depuis un tableur (CSV / XLSX).
 *
 * Le fichier est lu par `tableur.ts` (aucune dépendance externe), puis :
 *  1. les en-têtes sont reconnus malgré les accents, majuscules et variantes
 *     (« Date de naissance », « DDN », « Classe »…) ;
 *  2. chaque ligne est normalisée (dates, sexe, situation, téléphones) ;
 *  3. les champs absents reçoivent une valeur vide ou la valeur par défaut
 *     imposée par le schéma Prisma (email unique, téléphone, date de
 *     naissance et domicile obligatoires) ;
 *  4. l'élève est créé via `createEleve` puis rattaché à sa classe.
 *
 * Le résultat détaille les créations, les mises à jour, les doublons ignorés,
 * les avertissements (valeurs par défaut appliquées) et les erreurs par ligne.
 */

import type { SituationEleve } from '@prisma/client';
import { addEleveToClasse, createEleve, nextIm, prisma } from './prisma';
import type { Tableur } from './tableur';
import { formatClasseNom } from '$lib/utils';

/* ------------------------------------------------------------------ */
/* Colonnes reconnues                                                  */
/* ------------------------------------------------------------------ */

export type ChampImport =
	| 'im'
	| 'nom'
	| 'prenom'
	| 'dateNaissance'
	| 'lieuNaissance'
	| 'communeNaissance'
	| 'regionNaissance'
	| 'provinceNaissance'
	| 'sexe'
	| 'classe'
	| 'telephone'
	| 'email'
	| 'domicile'
	| 'fokontany'
	| 'commune'
	| 'regionResidence'
	| 'provinceResidence'
	| 'cin'
	| 'nomPere'
	| 'prenomPere'
	| 'telephonePere'
	| 'nomMere'
	| 'prenomMere'
	| 'telephoneMere'
	| 'nomTuteur'
	| 'prenomTuteur'
	| 'telephoneTuteur'
	| 'situation'
	| 'redoublant';

type DefinitionColonne = {
	champ: ChampImport;
	entete: string;
	exemple: string;
	obligatoire?: boolean;
	synonymes: string[];
};

/**
 * Modèle de fichier proposé au téléchargement. L'ordre est celui des colonnes
 * exportées : un fichier exporté peut être réimporté sans retouche.
 */
export const COLONNES: DefinitionColonne[] = [
	{
		champ: 'im',
		entete: 'IM',
		exemple: '1001',
		synonymes: ['im', 'matricule eleve', 'numero eleve', 'numero inscription', 'no']
	},
	{
		champ: 'nom',
		entete: 'Nom',
		exemple: 'RAKOTO',
		obligatoire: true,
		synonymes: ['nom', 'nom de famille', 'nom eleve', 'nom et prenom']
	},
	{
		champ: 'prenom',
		entete: 'Prenom(s)',
		exemple: 'Jean',
		obligatoire: true,
		synonymes: ['prenom', 'prenoms', 'prenom s', 'prenom eleve']
	},
	{
		champ: 'dateNaissance',
		entete: 'Date de naissance',
		exemple: '2010-05-12',
		obligatoire: true,
		synonymes: ['date de naissance', 'ddn', 'ne le', 'date naissance', 'naissance']
	},
	{
		champ: 'lieuNaissance',
		entete: 'Lieu de naissance',
		exemple: 'Antananarivo',
		synonymes: ['lieu de naissance', 'lieu naissance', 'ville de naissance']
	},
	{
		champ: 'communeNaissance',
		entete: 'Commune de naissance',
		exemple: 'Antananarivo',
		synonymes: ['commune de naissance', 'commune naissance']
	},
	{
		champ: 'regionNaissance',
		entete: 'Region de naissance',
		exemple: 'Analamanga',
		synonymes: ['region de naissance', 'region naissance']
	},
	{
		champ: 'provinceNaissance',
		entete: 'Province de naissance',
		exemple: 'Antananarivo',
		synonymes: ['province de naissance', 'province naissance']
	},
	{
		champ: 'sexe',
		entete: 'Sexe',
		exemple: 'M',
		synonymes: ['sexe', 'genre', 'm f']
	},
	{
		champ: 'classe',
		entete: 'Classe',
		exemple: '2nde A',
		synonymes: ['classe', 'niveau', 'classe actuelle', 'affectation']
	},
	{
		champ: 'telephone',
		entete: 'Telephone',
		exemple: '0341234567',
		synonymes: ['telephone', 'tel', 'telephone eleve', 'contact', 'mobile']
	},
	{
		champ: 'email',
		entete: 'Email',
		exemple: 'jean.rakoto@example.com',
		synonymes: ['email', 'e mail', 'mail', 'adresse email', 'courriel']
	},
	{
		champ: 'domicile',
		entete: 'Domicile',
		exemple: 'Lot II M 12 Bis',
		obligatoire: true,
		synonymes: ['domicile', 'adresse', 'adresse complete']
	},
	{
		champ: 'fokontany',
		entete: 'Fokontany',
		exemple: 'Ambohipo',
		obligatoire: true,
		synonymes: ['fokontany', 'fkt']
	},
	{
		champ: 'commune',
		entete: 'Commune de residence',
		exemple: 'Antananarivo',
		obligatoire: true,
		synonymes: ['commune de residence', 'commune', 'commune residence']
	},
	{
		champ: 'regionResidence',
		entete: 'Region de residence',
		exemple: 'Analamanga',
		synonymes: ['region de residence', 'region', 'region residence']
	},
	{
		champ: 'provinceResidence',
		entete: 'Province de residence',
		exemple: 'Antananarivo',
		synonymes: ['province de residence', 'province', 'province residence']
	},
	{
		champ: 'cin',
		entete: 'CIN',
		exemple: '101234567890',
		synonymes: ['cin', 'c i n', 'numero cin']
	},
	{
		champ: 'nomPere',
		entete: 'Nom du pere',
		exemple: 'RAKOTO',
		synonymes: ['nom du pere', 'nom pere', 'pere']
	},
	{
		champ: 'prenomPere',
		entete: 'Prenom du pere',
		exemple: 'Paul',
		synonymes: ['prenom du pere', 'prenom pere']
	},
	{
		champ: 'telephonePere',
		entete: 'Telephone du pere',
		exemple: '0340000000',
		synonymes: ['telephone du pere', 'tel pere', 'telephone pere']
	},
	{
		champ: 'nomMere',
		entete: 'Nom de la mere',
		exemple: 'RAKOTO',
		synonymes: ['nom de la mere', 'nom mere', 'mere']
	},
	{
		champ: 'prenomMere',
		entete: 'Prenom de la mere',
		exemple: 'Soa',
		synonymes: ['prenom de la mere', 'prenom mere']
	},
	{
		champ: 'telephoneMere',
		entete: 'Telephone de la mere',
		exemple: '0330000000',
		synonymes: ['telephone de la mere', 'tel mere', 'telephone mere']
	},
	{
		champ: 'nomTuteur',
		entete: 'Nom du tuteur',
		exemple: '',
		synonymes: ['nom du tuteur', 'nom tuteur', 'tuteur']
	},
	{
		champ: 'prenomTuteur',
		entete: 'Prenom du tuteur',
		exemple: '',
		synonymes: ['prenom du tuteur', 'prenom tuteur']
	},
	{
		champ: 'telephoneTuteur',
		entete: 'Telephone du tuteur',
		exemple: '',
		synonymes: ['telephone du tuteur', 'tel tuteur', 'telephone tuteur']
	},
	{
		champ: 'situation',
		entete: 'Situation',
		exemple: 'P',
		synonymes: ['situation', 'statut', 'passant ou redoublant']
	},
	{
		champ: 'redoublant',
		entete: 'Redoublant',
		exemple: 'non',
		synonymes: ['redoublant', 'redouble', 'oui non']
	}
];

export const ENTETES_MODELE = COLONNES.map((c) => c.entete);

/** Ligne d'exemple du modèle téléchargeable. */
export const LIGNE_EXEMPLE = COLONNES.map((c) => c.exemple);

/* Valeurs par défaut imposées par le schéma. */
export const DEFAUT_DATE_NAISSANCE = '2010-01-01';
export const DEFAUT_DOMICILE = '';
export const TAILLE_MAX_FICHIER = 8 * 1024 * 1024;

export type ValeursParDefaut = {
	dateNaissance: string;
	email: string;
	telephone: string;
	domicile: string;
	fokontany: string;
	commune: string;
	sexe: string;
	situation: SituationEleve;
};

export const VALEURS_PAR_DEFAUT: ValeursParDefaut = {
	dateNaissance: DEFAUT_DATE_NAISSANCE,
	email: 'généré automatiquement (prenom.nom@eleves.local)',
	telephone: 'vide',
	domicile: 'vide',
	fokontany: 'vide',
	commune: 'vide',
	sexe: 'vide',
	situation: 'P'
};

/* ------------------------------------------------------------------ */
/* Normalisation                                                       */
/* ------------------------------------------------------------------ */

/** Minuscules, sans accents, ponctuation réduite à des espaces. */
export function normaliserTexte(valeur: string): string {
	return (valeur ?? '')
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, ' ')
		.trim();
}

function vider(valeur: string | undefined | null): string {
	return (valeur ?? '').replace(/\s+/g, ' ').trim();
}

const SYNONYMES = new Map<string, ChampImport>();
for (const colonne of COLONNES) {
	SYNONYMES.set(normaliserTexte(colonne.entete), colonne.champ);
	for (const synonyme of colonne.synonymes) {
		const cle = normaliserTexte(synonyme);
		if (!SYNONYMES.has(cle)) SYNONYMES.set(cle, colonne.champ);
	}
}

export type ColonnesDetectees = {
	/** Index de colonne pour chaque champ reconnu. */
	index: Partial<Record<ChampImport, number>>;
	/** En-têtes du fichier qui n'ont pas pu être associés. */
	inconnues: string[];
	/** Champs absents du fichier. */
	manquants: ChampImport[];
};

export function analyserEntetes(entetes: string[]): ColonnesDetectees {
	const index: Partial<Record<ChampImport, number>> = {};
	const inconnues: string[] = [];

	entetes.forEach((entete, position) => {
		const cle = normaliserTexte(entete);
		if (!cle) return;
		const champ = SYNONYMES.get(cle);
		if (!champ) {
			inconnues.push(entete);
			return;
		}
		if (index[champ] === undefined) index[champ] = position;
	});

	const manquants = COLONNES.filter((c) => index[c.champ] === undefined).map((c) => c.champ);
	return { index, inconnues, manquants };
}

/* ------------------------------------------------------------------ */
/* Conversion des cellules                                             */
/* ------------------------------------------------------------------ */

/** Convertit un numéro de série Excel en date UTC. */
function dateDepuisSerie(serie: number): Date | null {
	// Excel compte les jours depuis le 1899-12-30 (bogue de l'année bissextile
	// 1900 corrigé par convention).
	const base = Date.UTC(1899, 11, 30);
	const date = new Date(base + serie * 86_400_000);
	return Number.isNaN(date.getTime()) ? null : date;
}

export function parserDate(valeur: string): Date | null {
	const texte = vider(valeur).replace(/^(\d{1,2})[h:]\d{0,2}$/, '');
	if (!texte) return null;

	// Numéro de série Excel (ex. 40179).
	if (/^\d{5}(\.\d+)?$/.test(texte)) {
		const date = dateDepuisSerie(Number(texte));
		if (date) return date;
	}

	// AAAA-MM-JJ (format ISO accepté par <input type="date">).
	let m = texte.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
	if (m) {
		const [, a, mois, jour] = m;
		return creerDate(Number(a), Number(mois), Number(jour));
	}

	// JJ/MM/AAAA ou JJ-MM-AA.
	m = texte.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
	if (m) {
		const [, jour, mois, annee] = m;
		let a = Number(annee);
		if (a < 100) a += a > 40 ? 1900 : 2000;
		return creerDate(a, Number(mois), Number(jour));
	}

	return null;
}

function creerDate(annee: number, mois: number, jour: number): Date | null {
	if (mois < 1 || mois > 12 || jour < 1 || jour > 31) return null;
	const date = new Date(Date.UTC(annee, mois - 1, jour));
	if (Number.isNaN(date.getTime())) return null;
	if (date.getUTCMonth() !== mois - 1 || date.getUTCDate() !== jour) return null;
	return date;
}

export function parserSexe(valeur: string): string | null {
	const cle = normaliserTexte(valeur);
	if (!cle) return null;
	if (['m', 'h', 'masculin', 'garcon', 'homme', 'male'].includes(cle)) return 'M';
	if (['f', 'feminin', 'fille', 'femme', 'female'].includes(cle)) return 'F';
	return null;
}

const SITUATIONS: SituationEleve[] = ['P', 'R', 'TP', 'TR', 'T', 'DP', 'D'];

export function parserSituation(valeur: string): SituationEleve | null {
	const cle = normaliserTexte(valeur).replace(/\s+/g, '').toUpperCase();
	if (!cle) return null;
	return SITUATIONS.includes(cle as SituationEleve) ? (cle as SituationEleve) : null;
}

const VERITES = ['oui', 'o', '1', 'true', 'vrai', 'yes', 'x', 'redoublant'];

export function parserBooleen(valeur: string): boolean | null {
	const cle = normaliserTexte(valeur);
	if (!cle) return null;
	return VERITES.includes(cle);
}

/** Garde le format accepté par l'application (`034…` ou `+261…`). */
export function nettoyerTelephone(valeur: string): string {
	const brut = vider(valeur).replace(/[\s.\-()]/g, '');
	if (!brut) return '';
	if (/^(\+261|0)[0-9]{9,10}$/.test(brut)) return brut;
	if (/^261[0-9]{9,10}$/.test(brut)) return `+${brut}`;
	const chiffres = brut.replace(/[^0-9+]/g, '');
	return /^(\+261|0)[0-9]{9,10}$/.test(chiffres) ? chiffres : '';
}

function nettoyerEmail(valeur: string): string {
	const texte = vider(valeur).toLowerCase();
	return /^[\w.+-]+@[\w.-]+\.\w+$/.test(texte) ? texte : '';
}

/* ------------------------------------------------------------------ */
/* Classes                                                             */
/* ------------------------------------------------------------------ */

export type ClasseRef = { id: string; niveau: number; nom: string | null };

/** Clé de comparaison tolérante : « 2nde A », « 2ND A », « 2nd a » → « 2nda ». */
export function cleClasse(valeur: string): string {
	return normaliserTexte(valeur)
		.replace(/\b2nde\b/g, '2nd')
		.replace(/\b1ere\b/g, '1er')
		.replace(/\bterminale\b/g, 'tle')
		.replace(/\s+/g, '');
}

export function indexerClasses(classes: ClasseRef[]): Map<string, ClasseRef> {
	const index = new Map<string, ClasseRef>();
	for (const classe of classes) {
		const candidats = [formatClasseNom(classe.niveau, classe.nom), classe.nom ?? ''];
		for (const candidat of candidats) {
			const cle = cleClasse(candidat);
			if (cle && !index.has(cle)) index.set(cle, classe);
		}
	}
	return index;
}

/* ------------------------------------------------------------------ */
/* Analyse des lignes                                                  */
/* ------------------------------------------------------------------ */

export type LignePreparee = {
	ligne: number;
	nom: string;
	prenom: string;
	classeId: string | null;
	classeTexte: string;
	donnees: {
		name: string;
		lastname: string;
		email: string;
		phone: string;
		domicile: string;
		fokontany: string;
		commune: string;
		dateNaissance: Date;
		lieuNaissance?: string;
		communeNaissance?: string;
		regionNaissance?: string;
		provinceNaissance?: string;
		regionResidence?: string;
		provinceResidence?: string;
		cin?: string;
		im: string | null;
		sexe: string | null;
		situation: SituationEleve;
		redoublant: boolean;
		nomPere: string | null;
		prenomPere: string | null;
		telephonePere: string | null;
		nomMere: string | null;
		prenomMere: string | null;
		telephoneMere: string | null;
		nomTuteur: string | null;
		prenomTuteur: string | null;
		telephoneTuteur: string | null;
	};
	erreurs: string[];
	avertissements: string[];
};

export type OptionsAnalyse = {
	classes: ClasseRef[];
	/** Classe imposée : ignore la colonne « Classe » du fichier. */
	classeIdForcee?: string | null;
};

export function preparerLignes(tableur: Tableur, options: OptionsAnalyse): LignePreparee[] {
	const { index } = analyserEntetes(tableur.entetes);
	const indexClasses = indexerClasses(options.classes);
	const parClasseForcee = options.classeIdForcee
		? options.classes.find((c) => c.id === options.classeIdForcee)
		: undefined;

	const lire = (cellules: string[], champ: ChampImport): string => {
		const position = index[champ];
		return position === undefined ? '' : vider(cellules[position] ?? '');
	};

	const resultat: LignePreparee[] = [];

	tableur.lignes.forEach((cellules, position) => {
		const numero = position + 2; // ligne 1 = en-têtes
		const erreurs: string[] = [];
		const avertissements: string[] = [];

		const nom = lire(cellules, 'nom');
		const prenom = lire(cellules, 'prenom');

		if (!nom && !prenom) {
			// Ligne de séparation : on l'ignore silencieusement.
			return;
		}
		if (!nom) erreurs.push('Nom manquant');
		if (!prenom) erreurs.push('Prénom(s) manquant');

		// Date de naissance : obligatoire en base → valeur par défaut.
		const dateTexte = lire(cellules, 'dateNaissance');
		let dateNaissance = parserDate(dateTexte);
		if (!dateNaissance) {
			dateNaissance = new Date(`${DEFAUT_DATE_NAISSANCE}T00:00:00.000Z`);
			avertissements.push(
				dateTexte
					? `Date « ${dateTexte} » illisible → ${DEFAUT_DATE_NAISSANCE}`
					: `Date de naissance absente → ${DEFAUT_DATE_NAISSANCE}`
			);
		}

		const situationTexte = lire(cellules, 'situation');
		const situationAnalysee = parserSituation(situationTexte);
		const redoublantColonne = parserBooleen(lire(cellules, 'redoublant'));
		const situation: SituationEleve = situationAnalysee ?? (redoublantColonne ? 'R' : 'P');
		if (situationTexte && !situationAnalysee)
			avertissements.push(`Situation « ${situationTexte} » inconnue → ${situation}`);

		const sexe = parserSexe(lire(cellules, 'sexe'));
		if (!sexe && lire(cellules, 'sexe'))
			avertissements.push(`Sexe « ${lire(cellules, 'sexe')} » non reconnu → vide`);

		const telephoneBrut = lire(cellules, 'telephone');
		const telephone = nettoyerTelephone(telephoneBrut);
		if (telephoneBrut && !telephone)
			avertissements.push(`Téléphone « ${telephoneBrut} » invalide → vide`);

		const telephonesResponsables: [ChampImport, string | null, string][] = [
			['telephonePere', null, 'père'],
			['telephoneMere', null, 'mère'],
			['telephoneTuteur', null, 'tuteur']
		];
		const telephones: Partial<Record<ChampImport, string | null>> = {};
		for (const [champ, , libelle] of telephonesResponsables) {
			const brut = lire(cellules, champ);
			const propre = nettoyerTelephone(brut);
			if (brut && !propre)
				avertissements.push(`Téléphone du ${libelle} « ${brut} » invalide → vide`);
			telephones[champ] = propre || null;
		}

		// Classe : imposée par l'interface, sinon colonne du fichier.
		let classeId: string | null = parClasseForcee?.id ?? null;
		let classeTexte = '';
		if (!parClasseForcee) {
			classeTexte = lire(cellules, 'classe');
			if (classeTexte) {
				const trouvee = indexClasses.get(cleClasse(classeTexte));
				if (trouvee) classeId = trouvee.id;
				else avertissements.push(`Classe « ${classeTexte} » introuvable → élève créé sans classe`);
			} else {
				avertissements.push('Classe absente → élève créé sans classe');
			}
		}

		const emailSaisi = nettoyerEmail(lire(cellules, 'email'));
		if (lire(cellules, 'email') && !emailSaisi)
			avertissements.push(`Email « ${lire(cellules, 'email')} » invalide → généré`);

		const im = lire(cellules, 'im');
		if (!im) avertissements.push('IM absent → numéro attribué automatiquement');

		resultat.push({
			ligne: numero,
			nom,
			prenom,
			classeId,
			classeTexte,
			erreurs,
			avertissements,
			donnees: {
				name: nom,
				lastname: prenom,
				email: emailSaisi,
				phone: telephone,
				domicile: lire(cellules, 'domicile'),
				fokontany: lire(cellules, 'fokontany'),
				commune: lire(cellules, 'commune'),
				dateNaissance,
				lieuNaissance: lire(cellules, 'lieuNaissance') || undefined,
				communeNaissance: lire(cellules, 'communeNaissance') || undefined,
				regionNaissance: lire(cellules, 'regionNaissance') || undefined,
				provinceNaissance: lire(cellules, 'provinceNaissance') || undefined,
				regionResidence: lire(cellules, 'regionResidence') || undefined,
				provinceResidence: lire(cellules, 'provinceResidence') || undefined,
				cin: lire(cellules, 'cin') || undefined,
				im: im || null,
				sexe,
				situation,
				redoublant: situation === 'R' || situation === 'TR',
				nomPere: lire(cellules, 'nomPere') || null,
				prenomPere: lire(cellules, 'prenomPere') || null,
				telephonePere: telephones.telephonePere ?? null,
				nomMere: lire(cellules, 'nomMere') || null,
				prenomMere: lire(cellules, 'prenomMere') || null,
				telephoneMere: telephones.telephoneMere ?? null,
				nomTuteur: lire(cellules, 'nomTuteur') || null,
				prenomTuteur: lire(cellules, 'prenomTuteur') || null,
				telephoneTuteur: telephones.telephoneTuteur ?? null
			}
		});
	});

	return resultat;
}

/* ------------------------------------------------------------------ */
/* Import                                                              */
/* ------------------------------------------------------------------ */

export type ModeDoublon = 'ignorer' | 'mettre-a-jour';

export type DetailErreur = { ligne: number; nom: string; messages: string[] };
export type DetailAvertissement = { ligne: number; nom: string; messages: string[] };

export type ResumeImport = {
	total: number;
	crees: number;
	misAJour: number;
	ignores: number;
	rejetes: number;
	classesUtilisees: { nom: string; eleves: number }[];
	erreurs: DetailErreur[];
	avertissements: DetailAvertissement[];
	colonnes: {
		reconnues: string[];
		inconnues: string[];
		manquantes: string[];
	};
	dureeMs: number;
};

/** Génère un email unique si le fichier n'en fournit pas (contrainte Prisma). */
function emailGenere(nom: string, prenom: string, occupes: Set<string>): string {
	const base = normaliserTexte(`${prenom} ${nom}`).replace(/\s+/g, '.') || 'eleve';
	let candidat = `${base}@eleves.local`;
	let compteur = 2;
	while (occupes.has(candidat)) {
		candidat = `${base}${compteur}@eleves.local`;
		compteur++;
	}
	return candidat;
}

export type OptionsImport = OptionsAnalyse & {
	anneeId: string;
	modeDoublon: ModeDoublon;
	/** Analyse seule, sans écriture en base. */
	simulation?: boolean;
};

export async function importerEleves(
	tableur: Tableur,
	options: OptionsImport
): Promise<ResumeImport> {
	const debut = Date.now();
	const lignes = preparerLignes(tableur, options);
	const entetes = analyserEntetes(tableur.entetes);

	// Emails déjà pris : une seule requête pour éviter un conflit d'unicité.
	const personnes = await prisma.personne.findMany({ select: { email: true } });
	const emailsOccupes = new Set(personnes.map((p) => p.email.toLowerCase()));

	const compteParClasse = new Map<string, { nom: string; eleves: number }>();
	const resume: ResumeImport = {
		total: lignes.length,
		crees: 0,
		misAJour: 0,
		ignores: 0,
		rejetes: 0,
		classesUtilisees: [],
		erreurs: [],
		avertissements: [],
		colonnes: {
			reconnues: COLONNES.filter((c) => entetes.index[c.champ] !== undefined).map((c) => c.entete),
			inconnues: entetes.inconnues,
			manquantes: COLONNES.filter((c) => entetes.index[c.champ] === undefined).map((c) => c.entete)
		},
		dureeMs: 0
	};

	const nomsClasses = new Map(options.classes.map((c) => [c.id, formatClasseNom(c.niveau, c.nom)]));

	for (const ligne of lignes) {
		const etiquette = `${ligne.nom} ${ligne.prenom}`.trim();
		if (ligne.erreurs.length > 0) {
			resume.rejetes++;
			resume.erreurs.push({ ligne: ligne.ligne, nom: etiquette, messages: ligne.erreurs });
			continue;
		}
		if (ligne.avertissements.length > 0) {
			resume.avertissements.push({
				ligne: ligne.ligne,
				nom: etiquette,
				messages: ligne.avertissements
			});
		}

		const donnees = ligne.donnees;

		// Doublon : même IM déjà présent en base.
		const existant = donnees.im
			? await prisma.eleve.findFirst({
					where: { im: { equals: donnees.im, mode: 'insensitive' as const } },
					select: { id: true }
				})
			: null;

		if (existant && options.modeDoublon === 'ignorer') {
			resume.ignores++;
			continue;
		}

		if (options.simulation) {
			if (existant) resume.misAJour++;
			else resume.crees++;
			continue;
		}

		try {
			if (existant) {
				await prisma.$transaction([
					prisma.personne.update({
						where: {
							id: (
								await prisma.eleve.findUniqueOrThrow({
									where: { id: existant.id },
									select: { personneId: true }
								})
							).personneId
						},
						data: {
							name: donnees.name,
							lastname: donnees.lastname,
							...(donnees.email && !emailsOccupes.has(donnees.email)
								? { email: donnees.email }
								: {}),
							...(donnees.phone ? { phone: donnees.phone } : {})
						}
					}),
					prisma.eleve.update({
						where: { id: existant.id },
						data: {
							dateNaissance: donnees.dateNaissance,
							sexe: donnees.sexe,
							situation: donnees.situation,
							redoublant: donnees.redoublant,
							...(donnees.lieuNaissance
								? { lieuNaissance: donnees.lieuNaissance.toUpperCase() }
								: {})
						}
					})
				]);
				resume.misAJour++;
			} else {
				const email = donnees.email || emailGenere(donnees.name, donnees.lastname, emailsOccupes);
				emailsOccupes.add(email.toLowerCase());
				donnees.email = email;
				// Champs texte obligatoires en base : on envoie une chaîne vide
				// plutôt que `null` pour ne pas violer la contrainte NOT NULL.
				if (!donnees.domicile) {
					donnees.domicile = '';
				}
				const cree = await createEleve(
					{
						name: donnees.name,
						lastname: donnees.lastname,
						email,
						phone: donnees.phone,
						domicile: donnees.domicile,
						fokontany: donnees.fokontany,
						commune: donnees.commune,
						regionResidence: donnees.regionResidence,
						provinceResidence: donnees.provinceResidence,
						dateNaissance: donnees.dateNaissance.toISOString(),
						lieuNaissance: donnees.lieuNaissance,
						communeNaissance: donnees.communeNaissance,
						regionNaissance: donnees.regionNaissance,
						provinceNaissance: donnees.provinceNaissance,
						cin: donnees.cin,
						nomPere: donnees.nomPere,
						prenomPere: donnees.prenomPere,
						telephonePere: donnees.telephonePere,
						nomMere: donnees.nomMere,
						prenomMere: donnees.prenomMere,
						telephoneMere: donnees.telephoneMere,
						nomTuteur: donnees.nomTuteur,
						prenomTuteur: donnees.prenomTuteur,
						telephoneTuteur: donnees.telephoneTuteur,
						im: donnees.im ?? (await nextIm()),
						sexe: donnees.sexe,
						redoublant: donnees.redoublant,
						situation: donnees.situation
					},
					options.anneeId
				);
				resume.crees++;

				if (ligne.classeId) {
					await addEleveToClasse(cree.eleve.id, ligne.classeId);
					const nomClasse = nomsClasses.get(ligne.classeId) || '';
					const entree = compteParClasse.get(ligne.classeId);
					if (entree) entree.eleves++;
					else compteParClasse.set(ligne.classeId, { nom: nomClasse, eleves: 1 });
				}
			}
		} catch (e: unknown) {
			const message = e instanceof Error ? e.message : 'Erreur inconnue';
			resume.rejetes++;
			resume.erreurs.push({ ligne: ligne.ligne, nom: etiquette, messages: [message] });
		}
	}

	resume.classesUtilisees = [...compteParClasse.values()].sort((a, b) =>
		a.nom.localeCompare(b.nom, 'fr')
	);
	resume.dureeMs = Date.now() - debut;
	return resume;
}
