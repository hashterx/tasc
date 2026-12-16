import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
	analyserEntetes,
	analyserNomClasse,
	cleClasse,
	indexerClasses,
	parserDate,
	parserSexe,
	parserSituation,
	preparerLignes
} from './eleveImport';
import { lireClasseur, lireTableur } from './tableur';

describe('normalisation des entêtes', () => {
	it('reconnaît les colonnes malgré accents, casse et synonymes', () => {
		const { index, inconnues, manquants } = analyserEntetes([
			'NOM',
			'Prénoms',
			'DDN',
			'Genre',
			'Classe',
			'Téléphone',
			'Colonne inutile'
		]);
		expect(index.nom).toBe(0);
		expect(index.prenom).toBe(1);
		expect(index.dateNaissance).toBe(2);
		expect(index.sexe).toBe(3);
		expect(index.classe).toBe(4);
		expect(index.telephone).toBe(5);
		expect(inconnues).toEqual(['Colonne inutile']);
		expect(manquants).toContain('im');
	});
});

describe('conversions', () => {
	it('parse les dates ISO, françaises et les numéros de série Excel', () => {
		expect(parserDate('2010-05-12')?.toISOString().slice(0, 10)).toBe('2010-05-12');
		expect(parserDate('12/05/2010')?.toISOString().slice(0, 10)).toBe('2010-05-12');
		expect(parserDate('12-05-10')?.toISOString().slice(0, 10)).toBe('2010-05-12');
		expect(parserDate('40179')?.toISOString().slice(0, 10)).toBe('2010-01-01');
		expect(parserDate('pas une date')).toBeNull();
		expect(parserDate('31/02/2010')).toBeNull();
	});

	it('rattrape les coquilles de séparateurs du fichier réel', () => {
		// Coquilles relevées dans static/eleve.xlsx.
		expect(parserDate('05/0702011')?.toISOString().slice(0, 10)).toBe('2011-07-05');
		expect(parserDate('19/02//2006')?.toISOString().slice(0, 10)).toBe('2006-02-19');
		expect(parserDate('14/09+/2008')?.toISOString().slice(0, 10)).toBe('2008-09-14');
		expect(parserDate('12052010')?.toISOString().slice(0, 10)).toBe('2010-05-12');
		// Dates réellement incomplètes : valeur par défaut appliquée par l'import.
		expect(parserDate('21/01/212')).toBeNull();
		expect(parserDate('0/05/2011')).toBeNull();
		expect(parserDate('04/02/201')).toBeNull();
	});
	it('normalise sexe et situation', () => {
		expect(parserSexe('Masculin')).toBe('M');
		expect(parserSexe('fille')).toBe('F');
		expect(parserSexe('')).toBeNull();
		expect(parserSituation('r')).toBe('R');
		expect(parserSituation('tp')).toBe('TP');
		expect(parserSituation('???')).toBeNull();
	});

	it('ramène les situations réelles vers l’énumération Prisma', () => {
		expect(parserSituation('PD')).toBe('DP');
		expect(parserSituation('p')).toBe('P');
		expect(parserSituation('TR/P')).toBe('TP');
		expect(parserSituation('TR P')).toBe('TP');
		expect(parserSituation('TRP')).toBe('TP');
		expect(parserSituation('P TR')).toBe('TP');
		expect(parserSituation('TR R')).toBe('TR');
		expect(parserSituation('TF')).toBe('T');
	});
	it('indexe les classes avec une clé tolérante', () => {
		const classes = [
			{ id: 'c1', niveau: 0, nom: 'A' },
			{ id: 'c2', niveau: 1, nom: 'B' },
			{ id: 'c3', niveau: 2, nom: 'OSE 1' }
		];
		const index = indexerClasses(classes);
		expect(cleClasse('2nde A')).toBe(cleClasse('2ND A'));
		expect(cleClasse('SECONDE A')).toBe(cleClasse('2nd A'));
		expect(cleClasse('PREMIERE OSE1')).toBe(cleClasse('1ère OSE 1'));
		expect(cleClasse('TERMINAL OSE 1')).toBe(cleClasse('Tle OSE 1'));
		expect(index.get(cleClasse('2ND A'))?.id).toBe('c1');
		expect(index.get(cleClasse('1ere B'))?.id).toBe('c2');
		expect(index.get(cleClasse('TERMINAL OSE 1'))?.id).toBe('c3');
	});

	it('décompose un libellé de classe pour la créer', () => {
		expect(analyserNomClasse('SECONDE 2')).toEqual({ niveau: 0, nom: '2' });
		expect(analyserNomClasse('PREMIERE OSE 1')).toEqual({ niveau: 1, nom: 'OSE 1' });
		expect(analyserNomClasse('TERMINAL S')).toEqual({ niveau: 2, nom: 'S' });
		expect(analyserNomClasse('TERMINALE OSE1')).toEqual({ niveau: 2, nom: 'OSE1' });
		expect(analyserNomClasse('Inconnue')).toBeNull();
	});
});

describe('preparerLignes', () => {
	const classes = [{ id: 'c1', niveau: 0, nom: 'A' }];
	const entetesBase = 'Nom;Prenom(s);Date de naissance;Sexe';

	it('applique les valeurs par défaut aux données facultatives invalides', () => {
		const tableur = lireTableur(
			'eleves.csv',
			Buffer.from(
				`${entetesBase};Classe;Telephone;Email\nRAKOTO;Jean;2010-05-12;M;2nde A;abc;pas-un-email\n`,
				'utf8'
			)
		);
		const [ligne] = preparerLignes(tableur, { classes });
		expect(ligne.erreurs).toEqual([]);
		expect(ligne.donnees.dateNaissance.toISOString().slice(0, 10)).toBe('2010-05-12');
		expect(ligne.donnees.sexe).toBe('M');
		expect(ligne.donnees.phone).toBe('');
		expect(ligne.donnees.email).toBe('');
		expect(ligne.donnees.domicile).toBe('');
		expect(ligne.donnees.situation).toBe('P');
		expect(ligne.donnees.im).toBeNull();
		expect(ligne.classeId).toBe('c1');
		expect(ligne.avertissements.length).toBeGreaterThan(0);
	});

	it('rejette les champs obligatoires manquants ou invalides', () => {
		const tableur = lireTableur(
			'eleves.csv',
			Buffer.from(
				'Nom;Prenom(s);Date de naissance;Sexe;Lieu de naissance;Domicile;Fokontany;Commune de residence;Nom du pere;Prenom du pere\nRAKOTO;Jean;;inconnu;;;;;;\n',
				'utf8'
			)
		);
		const [ligne] = preparerLignes(tableur, { classes });
		expect(ligne.erreurs).toEqual(
			expect.arrayContaining([
				'Date de naissance manquante',
				'Sexe « inconnu » non reconnu (attendu : M ou F)',
				'Lieu de naissance manquant',
				'Adresse (domicile) manquante',
				'Fokontany manquant',
				'Commune de résidence manquante',
				'Responsable manquant (père, mère ou tuteur)'
			])
		);
	});

	it('rejette une date illisible et un sexe absent', () => {
		const tableur = lireTableur(
			'eleves.csv',
			Buffer.from(`${entetesBase}\nRAKOTO;Jean;date-fausse;\nZAFY;Hery;2010-05-12;M\n`, 'utf8')
		);
		const [invalide, valide] = preparerLignes(tableur, { classes });
		expect(invalide.erreurs).toEqual(
			expect.arrayContaining(['Date de naissance invalide : « date-fausse »', 'Sexe manquant'])
		);
		expect(valide.erreurs).toEqual([]);
	});

	it('exige les paires nom/prénom des responsables quand les deux colonnes existent', () => {
		const tableur = lireTableur(
			'eleves.csv',
			Buffer.from(
				`${entetesBase};Nom du pere;Prenom du pere\nRAKOTO;Jean;2010-05-12;M;PERE;\n`,
				'utf8'
			)
		);
		const [ligne] = preparerLignes(tableur, { classes });
		expect(ligne.erreurs).toContain('Prénom du père manquant');
	});

	it('utilise l’adresse des parents si le domicile de l’élève est vide', () => {
		const tableur = lireTableur(
			'eleves.csv',
			Buffer.from(
				`${entetesBase};Domicile;Adresse des parents\nRAKOTO;Jean;2010-05-12;M;;Lot 4 Ambohipo\n`,
				'utf8'
			)
		);
		const [ligne] = preparerLignes(tableur, { classes });
		expect(ligne.erreurs).toEqual([]);
		expect(ligne.donnees.domicile).toBe('Lot 4 Ambohipo');
	});

	it('tolère les colonnes obligatoires absentes du fichier (hors sexe et date)', () => {
		const tableur = lireTableur(
			'eleves.csv',
			Buffer.from(`${entetesBase}\nRAKOTO;Jean;2010-05-12;F\n`, 'utf8')
		);
		const [ligne] = preparerLignes(tableur, { classes });
		expect(ligne.erreurs).toEqual([]);
	});

	it('rejette une ligne sans nom et ignore les lignes vides', () => {
		const tableur = lireTableur(
			'eleves.csv',
			Buffer.from(`${entetesBase}\n;Jean;2010-05-12;F\n;\nRAKOTO;Jean;2010-05-12;F\n`, 'utf8')
		);
		const lignes = preparerLignes(tableur, { classes });
		expect(lignes).toHaveLength(2);
		expect(lignes[0].erreurs).toContain('Nom manquant');
		expect(lignes[1].erreurs).toEqual([]);
	});

	it('accepte un élève sans prénom (prénom laissé vide)', () => {
		const tableur = lireTableur(
			'eleves.csv',
			Buffer.from(`${entetesBase}\nRAKOTO;;2010-05-12;M\nRANDRIA;;2010-05-12;F\n`, 'utf8')
		);
		const lignes = preparerLignes(tableur, { classes });
		expect(lignes).toHaveLength(2);
		expect(lignes[0].erreurs).toEqual([]);
		expect(lignes[0].donnees.name).toBe('RAKOTO');
		expect(lignes[0].donnees.lastname).toBe('');
		expect(lignes[0].avertissements).toContain('Prénom absent → vide');
		expect(lignes[1].donnees.name).toBe('RANDRIA');
		expect(lignes[1].donnees.lastname).toBe('');
	});

	it('accepte un fichier sans colonne prénom', () => {
		const tableur = lireTableur(
			'eleves.csv',
			Buffer.from('Nom;Date de naissance;Sexe\nRAKOTO;2010-05-12;M\n', 'utf8')
		);
		const [ligne] = preparerLignes(tableur, { classes });
		expect(ligne.erreurs).toEqual([]);
		expect(ligne.donnees.name).toBe('RAKOTO');
		expect(ligne.donnees.lastname).toBe('');
	});

	it('impose la classe passée en option', () => {
		const tableur = lireTableur(
			'eleves.csv',
			Buffer.from(`${entetesBase};Classe\nRAKOTO;Jean;2010-05-12;M;Inconnue\n`, 'utf8')
		);
		const [ligne] = preparerLignes(tableur, { classes, classeIdForcee: 'c1' });
		expect(ligne.classeId).toBe('c1');
		expect(ligne.avertissements.some((a) => a.includes('Classe'))).toBe(false);
	});
});

describe('fichier réel static/eleve.xlsx', () => {
	it('lit les deux feuilles et reconnaît toutes les colonnes utiles', () => {
		const buf = readFileSync('static/eleve.xlsx');
		const feuilles = lireClasseur('eleve.xlsx', buf);
		expect(feuilles.map((f) => f.nom)).toEqual(['INSCRIPTON 26-27', 'Feuil2']);
		expect(feuilles[0].tableur.lignes.length).toBe(843);
		expect(feuilles[1].tableur.lignes.length).toBe(44);

		const { index, inconnues, ignorees } = analyserEntetes(feuilles[0].tableur.entetes);
		expect(index.im).toBe(1);
		expect(index.classe).toBe(3);
		expect(index.nom).toBe(4);
		expect(index.prenom).toBe(5);
		expect(index.dateNaissance).toBe(6);
		expect(index.situation).toBe(9);
		expect(index.nomPere).toBe(10);
		expect(index.telephonePere).toBe(12);
		expect(index.nomMere).toBe(13);
		expect(index.telephoneMere).toBe(15);
		expect(index.domicile).toBe(21);
		expect(index.nomTuteur).toBe(17);
		expect(index.telephoneTuteur).toBe(20);
		expect(inconnues).toEqual([]);
		expect(ignorees).toContain('Profession');
		expect(ignorees).toContain('OBSERVATION');
	});

	it('prépare réellement les lignes du fichier (classes, dates, situations, contacts)', () => {
		const buf = readFileSync('static/eleve.xlsx');
		const feuille = lireClasseur('eleve.xlsx', buf)[0];
		const classes = [
			{ id: 'c-seconde2', niveau: 0, nom: '2' },
			{ id: 'c-term-s', niveau: 2, nom: 'S' }
		];
		const lignes = preparerLignes(feuille.tableur, { classes }, feuille.nom);
		expect(lignes.length).toBeGreaterThan(800);

		const premiere = lignes[0];
		expect(premiere.erreurs).toEqual([]);
		expect(premiere.classeId).toBe('c-seconde2');
		expect(premiere.donnees.im).toBe('4160');
		expect(premiere.donnees.name).toBe('AMBOM-PITIA');
		expect(premiere.donnees.lastname).toBe('Mioty Hasambarana');
		expect(premiere.donnees.dateNaissance.toISOString().slice(0, 10)).toBe('2012-12-26');
		expect(premiere.donnees.sexe).toBe('F');
		expect(premiere.donnees.situation).toBe('P');
		expect(premiere.donnees.telephonePere).toBe('0331312962');
		expect(premiere.donnees.telephoneMere).toBe('0330792513');
		expect(premiere.donnees.domicile).toBe('Lot H 36 Ter A Antanety Miadana Alasora');
		expect(premiere.donnees.nomPere).toBe('RANDRIARINIAINA Dada Alain');
		expect(premiere.donnees.telephoneTuteur).toBeNull();

		// Ligne avec date mal formée mais récupérable (05/0702011 → 2011-07-05).
		const coquille = lignes.find((l) => l.donnees.im === '4168');
		expect(coquille?.donnees.dateNaissance.toISOString().slice(0, 10)).toBe('2011-07-05');

		// Ligne avec date illisible → rejet avec message explicite (plus de date par défaut).
		const illisible = lignes.find((l) =>
			l.erreurs.some((e) => e.includes('Date de naissance invalide'))
		);
		expect(illisible).toBeDefined();

		// Adresse de l'élève vide → repli sur l'adresse des parents.
		const repliAdresse = lignes.find((l) => l.ligne === 75);
		expect(repliAdresse?.erreurs).toEqual([]);
		expect(repliAdresse?.donnees.domicile).toBe('VL 107 Ter Ampahibato');

		// Lignes réellement incomplètes (adresse, lieu ou date) : rejetées.
		expect(lignes.filter((l) => l.erreurs.length > 0).length).toBe(13);

		// Aucun rejet lié à une situation inconnue : PD/TR-P/TF sont ramenés.
		expect(lignes.some((l) => l.donnees.situation === 'DP')).toBe(true);

		// Un élève du fichier réel n'a pas de prénom : il est accepté avec un prénom vide.
		const sansPrenom = lignes.filter((l) => l.donnees.lastname === '');
		expect(sansPrenom.length).toBeGreaterThan(0);
		expect(sansPrenom.every((l) => l.erreurs.length === 0)).toBe(true);
		expect(sansPrenom.some((l) => l.avertissements.includes('Prénom absent → vide'))).toBe(true);

		// La seconde feuille, sans colonnes d'adresse ni de responsable, reste importable.
		const feuille2 = lireClasseur('eleve.xlsx', buf)[1];
		const lignes2 = preparerLignes(feuille2.tableur, { classes }, feuille2.nom);
		expect(lignes2.length).toBe(44);
		expect(lignes2.every((l) => l.erreurs.length === 0)).toBe(true);
	});
});
