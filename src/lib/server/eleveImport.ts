/**
 * Import d'élèves depuis un tableur (CSV / XLSX).
 *
 * Le fichier est lu par `tableur.ts` (aucune dépendance externe), puis :
 *  1. toutes les feuilles du classeur sont parcourues ;
 *  2. les en-têtes sont reconnus malgré les accents, majuscules, espaces et
 *     variantes (« N° MATRICULE », « DDN », « CONTACT »…) ; les colonnes
 *     propres au fichier administratif qui n'existent pas en base (profession,
 *     école d'origine, observations…) sont ignorées sans erreur ;
 *  3. chaque ligne est normalisée (dates, sexe, situation, téléphones) ;
 *  4. les champs absents reçoivent une valeur vide ou la valeur par défaut
 *     imposée par le schéma Prisma (email unique, téléphone, date de
 *     naissance) ;
 *  5. la classe est retrouvée (ou créée automatiquement si l'option est
 *     activée) puis l'élève est créé via `createEleve` et rattaché.
 *
 * Le résultat détaille les créations, les mises à jour, les doublons ignorés,
 * les avertissements (valeurs par défaut appliquées) et les erreurs par ligne.
 */

import type { SituationEleve } from '@prisma/client';
import { addEleveToClasse, createEleve, nextIm, prisma } from './prisma';
import type { FeuilleTableur, Tableur } from './tableur';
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
		synonymes: [
			'im',
			'matricule',
			'matricule eleve',
			'numero matricule',
			'n matricule',
			'no matricule',
			'numero eleve',
			'numero inscription'
		]
	},
	{
		champ: 'nom',
		entete: 'Nom',
		exemple: 'RAKOTO',
		obligatoire: true,
		synonymes: ['nom', 'noms', 'nom de famille', 'nom eleve', 'nom et prenom']
	},
	{
		champ: 'prenom',
		entete: 'Prenom(s)',
		exemple: 'Jean',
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
		obligatoire: true,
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
		obligatoire: true,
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
		synonymes: ['telephone', 'tel', 'telephone eleve', 'contact eleve', 'mobile']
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
		synonymes: [
			'domicile',
			'adresse',
			'adresse complete',
			'adresse de l eleve',
			'adresse eleve',
			'adresse du eleve'
		]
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
		synonymes: ['nom du pere', 'nom pere', 'pere', 'nom du parent']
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
		synonymes: [
			'telephone du pere',
			'tel pere',
			'telephone pere',
			'contact',
			'contact pere',
			'contact du pere'
		]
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
		synonymes: [
			'telephone de la mere',
			'tel mere',
			'telephone mere',
			'contact2',
			'contact 2',
			'contact mere',
			'contact de la mere'
		]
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
		synonymes: [
			'telephone du tuteur',
			'tel tuteur',
			'telephone tuteur',
			'contact3',
			'contact 3',
			'contact tuteur',
			'contact du tuteur'
		]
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

/**
 * Colonnes utilisées seulement en repli quand la colonne principale est
 * absente du fichier (« Adresse des parents » → domicile).
 */
const COLONNES_SECONDAIRES: { champ: ChampImport; synonymes: string[] }[] = [
	{
		champ: 'domicile',
		synonymes: ['adresse des parents', 'adresse parentale', 'adresse du tuteur']
	}
];

/**
 * Colonnes du fichier administratif sans équivalent en base : reconnues et
 * ignorées proprement (listées dans le résumé au lieu d'être « inconnues »).
 */
const COLONNES_IGNOREES = [
	'n ordre',
	'numero ordre',
	'no ordre',
	'profession',
	'profession2',
	'profession 2',
	'proffession',
	'profession du pere',
	'profession de la mere',
	'profession du tuteur',
	'n nombre de collateraux',
	'nombre de collateraux',
	'nombre de collateraux',
	'ecole d origine',
	'ecole origine',
	'etat de sante',
	'difficulte sur le trajet',
	'type d handicap',
	'type handicap',
	'observation',
	'observations'
];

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

const SYNONYMES_SECONDAIRES = new Map<string, ChampImport>();
for (const colonne of COLONNES_SECONDAIRES) {
	for (const synonyme of colonne.synonymes) {
		SYNONYMES_SECONDAIRES.set(normaliserTexte(synonyme), colonne.champ);
	}
}

const IGNOREES = new Set(COLONNES_IGNOREES.map((s) => normaliserTexte(s)));

export type ColonnesDetectees = {
	/** Index de colonne pour chaque champ reconnu. */
	index: Partial<Record<ChampImport, number>>;
	/** Colonnes de repli (ex. « Adresse des parents » pour le domicile). */
	secondaires: Partial<Record<ChampImport, number[]>>;
	/** En-têtes du fichier qui n'ont pas pu être associés. */
	inconnues: string[];
	/** En-têtes connus mais sans champ en base (profession, observation…). */
	ignorees: string[];
	/** Champs absents du fichier. */
	manquants: ChampImport[];
};

export function analyserEntetes(entetes: string[]): ColonnesDetectees {
	const index: Partial<Record<ChampImport, number>> = {};
	const secondaires: { champ: ChampImport; position: number; entete: string }[] = [];
	const secondairesIndex: Partial<Record<ChampImport, number[]>> = {};
	const inconnues: string[] = [];
	const ignorees: string[] = [];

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

		const secondaire = SYNONYMES_SECONDAIRES.get(cle);
		if (secondaire) {
			secondaires.push({ champ: secondaire, position, entete: brut });
			return;
		}

		if (IGNOREES.has(cle)) {
			ignorees.push(brut);
			return;
		}

		inconnues.push(brut);
	});

	// Les colonnes secondaires servent de repli quand la principale est vide.
	for (const secondaire of secondaires) {
		if (index[secondaire.champ] === undefined) {
			index[secondaire.champ] = secondaire.position;
		} else {
			ignorees.push(secondaire.entete);
			(secondairesIndex[secondaire.champ] ??= []).push(secondaire.position);
		}
	}

	const manquants = COLONNES.filter((c) => index[c.champ] === undefined).map((c) => c.champ);
	return { index, secondaires: secondairesIndex, inconnues, ignorees, manquants };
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

function creerDate(annee: number, mois: number, jour: number): Date | null {
	if (mois < 1 || mois > 12 || jour < 1 || jour > 31) return null;
	if (annee < 1900 || annee > 2100) return null;
	const date = new Date(Date.UTC(annee, mois - 1, jour));
	if (Number.isNaN(date.getTime())) return null;
	if (date.getUTCMonth() !== mois - 1 || date.getUTCDate() !== jour) return null;
	return date;
}

function dateDepuisTroisNombres(jour: number, mois: number, annee: number): Date | null {
	let a = annee;
	if (a < 100) a += a > 40 ? 1900 : 2000;
	return creerDate(a, mois, jour);
}

/**
 * Analyse une date saisie sous n'importe quelle forme courante : série Excel,
 * AAAA-MM-JJ, JJ/MM/AAAA, JJ-MM-AA, date collée sans séparateur (`12052010`)
 * ou avec une coquille de séparateur (`05/0702011`, `19/02//2006`,
 * `14/09+/2008`). Renvoie `null` si la date est réellement illisible.
 */
export function parserDate(valeur: string): Date | null {
	let texte = vider(valeur);
	if (!texte) return null;

	// Numéro de série Excel (ex. 40179).
	if (/^\d{5}(\.\d+)?$/.test(texte)) {
		const date = dateDepuisSerie(Number(texte));
		if (date) return date;
	}

	// On ne garde que chiffres et séparateurs, puis on uniformise en « / ».
	texte = texte
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[^0-9/.\s-]/g, '')
		.replace(/\s+/g, '')
		.replace(/[.-]/g, '/')
		.replace(/\/+/g, '/')
		.replace(/^\/+|\/+$/g, '');
	if (!texte) return null;

	// Date compacte à 8 chiffres JJMMAAAA.
	if (/^\d{8}$/.test(texte)) {
		return dateDepuisTroisNombres(
			Number(texte.slice(0, 2)),
			Number(texte.slice(2, 4)),
			Number(texte.slice(4, 8))
		);
	}

	const parties = texte.split('/').filter(Boolean);
	if (parties.length < 2 || parties.length > 3) return null;

	// AAAA-MM-JJ (format ISO accepté par <input type="date">).
	if (parties.length === 3 && parties[0].length === 4) {
		return creerDate(Number(parties[0]), Number(parties[1]), Number(parties[2]));
	}

	if (parties.length === 2) {
		// JJ/MMAAAA collé : « 05/0702011 » ou « 05/07/2011 » déjà découpé.
		const [jour, reste] = parties;
		if (reste.length >= 5) {
			return dateDepuisTroisNombres(
				Number(jour),
				Number(reste.slice(0, 2)),
				Number(reste.slice(2))
			);
		}
		return null;
	}

	const [jour, mois, annee] = parties;
	if (!jour || !mois || !annee) return null;
	return dateDepuisTroisNombres(Number(jour), Number(mois), Number(annee));
}

export function parserSexe(valeur: string): string | null {
	const cle = normaliserTexte(valeur);
	if (!cle) return null;
	if (['m', 'h', 'masculin', 'garcon', 'homme', 'male', 'g'].includes(cle)) return 'M';
	if (['f', 'feminin', 'fille', 'femme', 'female'].includes(cle)) return 'F';
	return null;
}

const SITUATIONS: SituationEleve[] = ['P', 'R', 'TP', 'TR', 'T', 'DP', 'D'];

/**
 * Situations rencontrées dans les fichiers réels, ramenées vers les valeurs
 * de l'énumération Prisma (`PD` → `DP`, `TR/P` → `TP`, etc.).
 */
const ALIAS_SITUATION: Record<string, SituationEleve> = {
	P: 'P',
	R: 'R',
	TP: 'TP',
	TR: 'TR',
	T: 'T',
	DP: 'DP',
	D: 'D',
	PD: 'DP',
	TRP: 'TP',
	PTR: 'TP',
	PT: 'TP',
	TRR: 'TR',
	TF: 'T',
	PR: 'P'
};

export function parserSituation(valeur: string): SituationEleve | null {
	const cle = normaliserTexte(valeur).replace(/\s+/g, '').toUpperCase();
	if (!cle) return null;
	if (SITUATIONS.includes(cle as SituationEleve)) return cle as SituationEleve;
	return ALIAS_SITUATION[cle] ?? null;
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

/**
 * Clé de comparaison tolérante : « 2nde A », « 2ND A », « SECONDE A »,
 * « PREMIERE OSE1 » et « 1ère OSE 1 » donnent la même clé.
 */
export function cleClasse(valeur: string): string {
	return normaliserTexte(valeur)
		.replace(/\bseconde\b/g, '2nde')
		.replace(/\bpremiere\b/g, '1ere')
		.replace(/\bterminale\b/g, 'tle')
		.replace(/\bterminal\b/g, 'tle')
		.replace(/\b2nde\b/g, '2nd')
		.replace(/\b1ere\b/g, '1er')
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

/**
 * Décompose un libellé de classe (« SECONDE 2 », « PREMIERE OSE 1 »,
 * « TERMINAL S », « 2nde A ») en niveau (0 = 2nde, 1 = 1ère, 2 = Tle) et nom.
 * Renvoie `null` si le niveau n'est pas reconnaissable.
 */
export function analyserNomClasse(texte: string): { niveau: number; nom: string } | null {
	const brut = vider(texte);
	if (!brut) return null;
	const premier = normaliserTexte(brut).split(' ')[0] ?? '';
	let niveau: number | null = null;
	if (['seconde', '2nde', '2nd', '2e'].includes(premier)) niveau = 0;
	else if (['premiere', '1ere', '1er', '1e'].includes(premier)) niveau = 1;
	else if (['terminale', 'terminal', 'tle'].includes(premier)) niveau = 2;
	if (niveau === null) return null;

	const espace = brut.search(/\s/);
	const reste = espace === -1 ? '' : brut.slice(espace).trim();
	return { niveau, nom: reste.toUpperCase() };
}

/* ------------------------------------------------------------------ */
/* Analyse des lignes                                                  */
/* ------------------------------------------------------------------ */

export type LignePreparee = {
	feuille: string;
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

export function preparerLignes(
	tableur: Tableur,
	options: OptionsAnalyse,
	feuille = ''
): LignePreparee[] {
	const { index, secondaires } = analyserEntetes(tableur.entetes);
	const indexClasses = indexerClasses(options.classes);
	const parClasseForcee = options.classeIdForcee
		? options.classes.find((c) => c.id === options.classeIdForcee)
		: undefined;

	const aColonne = (champ: ChampImport): boolean => index[champ] !== undefined;

	const lirePosition = (cellules: string[], position: number): string =>
		vider(cellules[position] ?? '');

	const lire = (cellules: string[], champ: ChampImport): string => {
		const position = index[champ];
		return position === undefined ? '' : lirePosition(cellules, position);
	};

	/** Lit la première colonne de repli renseignée (ex. adresse des parents). */
	const lireSecondaire = (cellules: string[], champ: ChampImport): string => {
		for (const position of secondaires[champ] ?? []) {
			const valeur = lirePosition(cellules, position);
			if (valeur) return valeur;
		}
		return '';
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
		if (!prenom) avertissements.push('Prénom absent → vide');

		// Date de naissance : obligatoire.
		const dateTexte = lire(cellules, 'dateNaissance');
		let dateNaissance = parserDate(dateTexte);
		if (!dateNaissance) {
			dateNaissance = new Date(`${DEFAUT_DATE_NAISSANCE}T00:00:00.000Z`);
			erreurs.push(
				dateTexte ? `Date de naissance invalide : « ${dateTexte} »` : 'Date de naissance manquante'
			);
		}

		const situationTexte = lire(cellules, 'situation');
		const situationAnalysee = parserSituation(situationTexte);
		const redoublantColonne = parserBooleen(lire(cellules, 'redoublant'));
		const situation: SituationEleve = situationAnalysee ?? (redoublantColonne ? 'R' : 'P');
		if (situationTexte && !situationAnalysee)
			avertissements.push(`Situation « ${situationTexte} » inconnue → ${situation}`);
		if (!situationTexte && !redoublantColonne) {
			// Valeur par défaut du schéma : rien à signaler, sauf si la colonne manque.
			if (index.situation === undefined && index.redoublant === undefined) {
				avertissements.push(`Situation absente → ${situation}`);
			}
		}

		// Sexe : obligatoire (M ou F).
		const sexeBrut = lire(cellules, 'sexe');
		const sexe = parserSexe(sexeBrut);
		if (!sexe) {
			erreurs.push(
				sexeBrut ? `Sexe « ${sexeBrut} » non reconnu (attendu : M ou F)` : 'Sexe manquant'
			);
		}

		const telephoneBrut = lire(cellules, 'telephone');
		const telephone = nettoyerTelephone(telephoneBrut);
		if (telephoneBrut && !telephone)
			avertissements.push(`Téléphone « ${telephoneBrut} » invalide → vide`);

		const telephonesResponsables: [ChampImport, string][] = [
			['telephonePere', 'père'],
			['telephoneMere', 'mère'],
			['telephoneTuteur', 'tuteur']
		];
		const telephones: Partial<Record<ChampImport, string | null>> = {};
		for (const [champ, libelle] of telephonesResponsables) {
			const brut = lire(cellules, champ);
			const propre = nettoyerTelephone(brut);
			if (brut && !propre)
				avertissements.push(`Téléphone du ${libelle} « ${brut} » invalide → vide`);
			telephones[champ] = propre || null;
		}

		// Champs obligatoires lorsqu'ils sont prévus par le fichier : une valeur
		// vide est un rejet ; une colonne absente est simplement signalée.
		const lieuNaissance = lire(cellules, 'lieuNaissance');
		if (!lieuNaissance && aColonne('lieuNaissance')) erreurs.push('Lieu de naissance manquant');

		const domicile = lire(cellules, 'domicile') || lireSecondaire(cellules, 'domicile');
		const aColonneAdresse = aColonne('domicile') || (secondaires.domicile?.length ?? 0) > 0;
		if (!domicile && aColonneAdresse) erreurs.push('Adresse (domicile) manquante');

		const fokontany = lire(cellules, 'fokontany');
		if (!fokontany && aColonne('fokontany')) erreurs.push('Fokontany manquant');

		const commune = lire(cellules, 'commune');
		if (!commune && aColonne('commune')) erreurs.push('Commune de résidence manquante');

		const responsables = [
			{
				nom: lire(cellules, 'nomPere'),
				prenom: lire(cellules, 'prenomPere'),
				libelle: 'père',
				nomChamp: 'nomPere' as const,
				prenomChamp: 'prenomPere' as const
			},
			{
				nom: lire(cellules, 'nomMere'),
				prenom: lire(cellules, 'prenomMere'),
				libelle: 'mère',
				nomChamp: 'nomMere' as const,
				prenomChamp: 'prenomMere' as const
			},
			{
				nom: lire(cellules, 'nomTuteur'),
				prenom: lire(cellules, 'prenomTuteur'),
				libelle: 'tuteur',
				nomChamp: 'nomTuteur' as const,
				prenomChamp: 'prenomTuteur' as const
			}
		];
		const aColonnesResponsable = responsables.some(
			(r) => aColonne(r.nomChamp) || aColonne(r.prenomChamp)
		);
		for (const r of responsables) {
			if (!aColonne(r.nomChamp) || !aColonne(r.prenomChamp)) continue;
			if (r.nom && !r.prenom) erreurs.push(`Prénom du ${r.libelle} manquant`);
			if (!r.nom && r.prenom) erreurs.push(`Nom du ${r.libelle} manquant`);
		}
		if (aColonnesResponsable && !responsables.some((r) => r.nom || r.prenom)) {
			erreurs.push('Responsable manquant (père, mère ou tuteur)');
		}

		// Classe : imposée par l'interface, sinon colonne du fichier.
		let classeId: string | null = parClasseForcee?.id ?? null;
		let classeTexte = '';
		if (!parClasseForcee) {
			classeTexte = lire(cellules, 'classe');
			if (classeTexte) {
				const trouvee = indexClasses.get(cleClasse(classeTexte));
				if (trouvee) classeId = trouvee.id;
				else avertissements.push(`Classe « ${classeTexte} » introuvable`);
			} else {
				avertissements.push('Classe absente → élève créé sans classe');
			}
		}

		const emailBrut = lire(cellules, 'email');
		const emailSaisi = nettoyerEmail(emailBrut);
		if (emailBrut && !emailSaisi) avertissements.push(`Email « ${emailBrut} » invalide → généré`);

		const im = lire(cellules, 'im');
		if (!im) avertissements.push('IM absent → numéro attribué automatiquement');

		const [pere, mere, tuteur] = responsables;

		resultat.push({
			feuille,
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
				domicile,
				fokontany,
				commune,
				dateNaissance,
				lieuNaissance: lieuNaissance || undefined,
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
				nomPere: pere.nom || null,
				prenomPere: pere.prenom || null,
				telephonePere: telephones.telephonePere ?? null,
				nomMere: mere.nom || null,
				prenomMere: mere.prenom || null,
				telephoneMere: telephones.telephoneMere ?? null,
				nomTuteur: tuteur.nom || null,
				prenomTuteur: tuteur.prenom || null,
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

export type DetailErreur = {
	feuille?: string;
	ligne: number;
	nom: string;
	messages: string[];
};
export type DetailAvertissement = {
	feuille?: string;
	ligne: number;
	nom: string;
	messages: string[];
};

export type ResumeImport = {
	total: number;
	crees: number;
	misAJour: number;
	ignores: number;
	rejetes: number;
	classesUtilisees: { nom: string; eleves: number }[];
	/** Classes créées automatiquement (ou qui le seraient en simulation). */
	classesCreees: { nom: string; eleves: number }[];
	feuilles: { nom: string; lignes: number }[];
	erreurs: DetailErreur[];
	avertissements: DetailAvertissement[];
	colonnes: {
		reconnues: string[];
		ignorees: string[];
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
	/** Crée en base les classes présentes dans le fichier mais absentes de l'année. */
	creerClasses?: boolean;
	/** Analyse seule, sans écriture en base. */
	simulation?: boolean;
};

export async function importerEleves(
	feuilles: FeuilleTableur[],
	options: OptionsImport
): Promise<ResumeImport> {
	const debut = Date.now();
	const creerClasses = options.creerClasses ?? true;

	// Analyse de toutes les feuilles avec les colonnes de la première.
	const entetesReference = feuilles[0]?.tableur.entetes ?? [];
	const entetes = analyserEntetes(entetesReference);
	const lignes: LignePreparee[] = [];
	for (const feuille of feuilles) {
		lignes.push(...preparerLignes(feuille.tableur, options, feuille.nom));
	}

	const resume: ResumeImport = {
		total: lignes.length,
		crees: 0,
		misAJour: 0,
		ignores: 0,
		rejetes: 0,
		classesUtilisees: [],
		classesCreees: [],
		feuilles: feuilles.map((f) => ({ nom: f.nom, lignes: f.tableur.lignes.length })),
		erreurs: [],
		avertissements: [],
		colonnes: {
			reconnues: COLONNES.filter((c) => entetes.index[c.champ] !== undefined).map((c) => c.entete),
			ignorees: entetes.ignorees,
			inconnues: entetes.inconnues,
			manquantes: COLONNES.filter((c) => entetes.index[c.champ] === undefined).map((c) => c.entete)
		},
		dureeMs: 0
	};

	/* --- Résolution / création des classes ------------------------- */
	const refsClasses: ClasseRef[] = options.classes.map((c) => ({ ...c }));
	const indexClasses = indexerClasses(refsClasses);
	const nomsClasses = new Map<string, string>(
		refsClasses.map((c) => [c.id, formatClasseNom(c.niveau, c.nom)])
	);
	const classesCreeesCompte = new Map<string, { nom: string; eleves: number }>();

	const textesInconnus = new Map<string, string>(); // clé → texte tel quel
	for (const ligne of lignes) {
		if (ligne.erreurs.length > 0 || ligne.classeId || !ligne.classeTexte) continue;
		const cle = cleClasse(ligne.classeTexte);
		if (cle && !indexClasses.has(cle) && !textesInconnus.has(cle)) {
			textesInconnus.set(cle, ligne.classeTexte);
		}
	}

	const idSimule = (cle: string) => `sim:${cle}`;

	for (const [cle, texte] of textesInconnus) {
		const analyse = analyserNomClasse(texte);
		if (!analyse) continue; // niveau non reconnu : la classe reste introuvable
		const nomAffiche = formatClasseNom(analyse.niveau, analyse.nom);
		let id: string;
		if (options.simulation) {
			if (!creerClasses) continue;
			id = idSimule(cle);
			classesCreeesCompte.set(id, { nom: nomAffiche, eleves: 0 });
		} else if (creerClasses) {
			try {
				const creee = await prisma.classe.create({
					data: {
						nom: analyse.nom || null,
						niveau: analyse.niveau,
						anneeId: options.anneeId,
						elevesCount: 0
					},
					select: { id: true }
				});
				id = creee.id;
				classesCreeesCompte.set(id, { nom: nomAffiche, eleves: 0 });
			} catch {
				continue;
			}
		} else {
			continue;
		}
		const ref: ClasseRef = { id, niveau: analyse.niveau, nom: analyse.nom || null };
		refsClasses.push(ref);
		nomsClasses.set(id, nomAffiche);
		indexClasses.set(cle, ref);
		for (const candidat of [nomAffiche, analyse.nom]) {
			const c = cleClasse(candidat);
			if (c && !indexClasses.has(c)) indexClasses.set(c, ref);
		}
	}

	// Affecte les lignes aux classes résolues/créées et ajuste les messages.
	for (const ligne of lignes) {
		if (ligne.erreurs.length > 0) continue;
		if (!ligne.classeId && ligne.classeTexte) {
			const trouvee = indexClasses.get(cleClasse(ligne.classeTexte));
			if (trouvee) {
				ligne.classeId = trouvee.id;
				ligne.avertissements = ligne.avertissements.filter((a) => !a.startsWith('Classe «'));
			} else {
				ligne.avertissements = ligne.avertissements.map((a) =>
					a.startsWith('Classe «') ? `${a} → élève créé sans classe` : a
				);
			}
		}
	}

	const compteParClasse = new Map<string, { nom: string; eleves: number }>();
	const compterClasse = (classeId: string) => {
		const nom = nomsClasses.get(classeId) ?? '';
		const entree = compteParClasse.get(classeId);
		if (entree) entree.eleves++;
		else compteParClasse.set(classeId, { nom, eleves: 1 });
		if (classesCreeesCompte.has(classeId)) classesCreeesCompte.get(classeId)!.eleves++;
	};

	/* --- Emails déjà pris ------------------------------------------ */
	const personnes = await prisma.personne.findMany({ select: { email: true } });
	const emailsOccupes = new Set(personnes.map((p) => p.email.toLowerCase()));

	/* --- Lignes : doublons internes, écriture ---------------------- */
	const vus = new Map<string, { feuille: string; ligne: number }>();

	for (const ligne of lignes) {
		const etiquette = `${ligne.nom} ${ligne.prenom}`.trim();
		const ajouterAvertissement = (messages: string[]) => {
			if (messages.length === 0) return;
			resume.avertissements.push({
				feuille: ligne.feuille || undefined,
				ligne: ligne.ligne,
				nom: etiquette,
				messages
			});
		};

		if (ligne.erreurs.length > 0) {
			resume.rejetes++;
			resume.erreurs.push({
				feuille: ligne.feuille || undefined,
				ligne: ligne.ligne,
				nom: etiquette,
				messages: ligne.erreurs
			});
			continue;
		}

		const donnees = ligne.donnees;

		// Doublon à l'intérieur du fichier (même IM sur plusieurs lignes/feuilles).
		const cleIm = donnees.im ? donnees.im.trim().toLowerCase() : '';
		if (cleIm && vus.has(cleIm)) {
			const precedent = vus.get(cleIm)!;
			resume.ignores++;
			ajouterAvertissement([
				`IM ${donnees.im} déjà présent dans le fichier (${precedent.feuille || 'feuille 1'} ligne ${precedent.ligne}) → ligne ignorée`
			]);
			continue;
		}
		if (cleIm) vus.set(cleIm, { feuille: ligne.feuille, ligne: ligne.ligne });

		ajouterAvertissement(ligne.avertissements);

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
			if (ligne.classeId) compterClasse(ligne.classeId);
			continue;
		}

		try {
			if (existant) {
				const detail = await prisma.eleve.findUniqueOrThrow({
					where: { id: existant.id },
					select: { personneId: true }
				});
				await prisma.$transaction([
					prisma.personne.update({
						where: { id: detail.personneId },
						data: {
							name: donnees.name,
							lastname: donnees.lastname,
							...(donnees.email && !emailsOccupes.has(donnees.email)
								? { email: donnees.email }
								: {}),
							...(donnees.phone ? { phone: donnees.phone } : {}),
							...(donnees.domicile ? { domicile: donnees.domicile } : {}),
							...(donnees.fokontany ? { fokontany: donnees.fokontany } : {}),
							...(donnees.commune ? { commune: donnees.commune } : {})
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
								: {}),
							...(donnees.cin ? { cin: donnees.cin } : {}),
							...(donnees.nomPere ? { nomPere: donnees.nomPere } : {}),
							...(donnees.prenomPere ? { prenomPere: donnees.prenomPere } : {}),
							...(donnees.telephonePere ? { telephonePere: donnees.telephonePere } : {}),
							...(donnees.nomMere ? { nomMere: donnees.nomMere } : {}),
							...(donnees.prenomMere ? { prenomMere: donnees.prenomMere } : {}),
							...(donnees.telephoneMere ? { telephoneMere: donnees.telephoneMere } : {}),
							...(donnees.nomTuteur ? { nomTuteur: donnees.nomTuteur } : {}),
							...(donnees.prenomTuteur ? { prenomTuteur: donnees.prenomTuteur } : {}),
							...(donnees.telephoneTuteur ? { telephoneTuteur: donnees.telephoneTuteur } : {})
						}
					})
				]);
				if (ligne.classeId) {
					await addEleveToClasse(existant.id, ligne.classeId);
					compterClasse(ligne.classeId);
				}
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
					compterClasse(ligne.classeId);
				}
			}
		} catch (e: unknown) {
			const message = e instanceof Error ? e.message : 'Erreur inconnue';
			resume.rejetes++;
			resume.erreurs.push({
				feuille: ligne.feuille || undefined,
				ligne: ligne.ligne,
				nom: etiquette,
				messages: [message]
			});
		}
	}

	resume.classesUtilisees = [...compteParClasse.values()].sort((a, b) =>
		a.nom.localeCompare(b.nom, 'fr')
	);
	resume.classesCreees = [...classesCreeesCompte.values()].sort((a, b) =>
		a.nom.localeCompare(b.nom, 'fr')
	);
	resume.dureeMs = Date.now() - debut;
	return resume;
}
