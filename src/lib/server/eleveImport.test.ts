import { describe, expect, it } from 'vitest';
import {
	analyserEntetes,
	cleClasse,
	DEFAUT_DATE_NAISSANCE,
	indexerClasses,
	parserDate,
	parserSexe,
	parserSituation,
	preparerLignes
} from './eleveImport';
import { lireTableur } from './tableur';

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

	it('normalise sexe et situation', () => {
		expect(parserSexe('Masculin')).toBe('M');
		expect(parserSexe('fille')).toBe('F');
		expect(parserSexe('')).toBeNull();
		expect(parserSituation('r')).toBe('R');
		expect(parserSituation('tp')).toBe('TP');
		expect(parserSituation('???')).toBeNull();
	});

	it('indexe les classes avec une clé tolérante', () => {
		const classes = [
			{ id: 'c1', niveau: 0, nom: 'A' },
			{ id: 'c2', niveau: 1, nom: 'B' }
		];
		const index = indexerClasses(classes);
		expect(cleClasse('2nde A')).toBe(cleClasse('2ND A'));
		expect(index.get(cleClasse('2ND A'))?.id).toBe('c1');
		expect(index.get(cleClasse('1ere B'))?.id).toBe('c2');
	});
});

describe('preparerLignes', () => {
	const classes = [{ id: 'c1', niveau: 0, nom: 'A' }];

	it('applique les valeurs par défaut aux données absentes ou invalides', () => {
		const tableur = lireTableur(
			'eleves.csv',
			Buffer.from(
				'\uFEFFNom;Prenom(s);Date de naissance;Sexe;Classe;Telephone;Email\nRAKOTO;Jean;date-fausse;inconnu;2nde A;abc;pas-un-email\n',
				'utf8'
			)
		);
		const [ligne] = preparerLignes(tableur, { classes });
		expect(ligne.erreurs).toEqual([]);
		expect(ligne.donnees.dateNaissance.toISOString().slice(0, 10)).toBe(DEFAUT_DATE_NAISSANCE);
		expect(ligne.donnees.sexe).toBeNull();
		expect(ligne.donnees.phone).toBe('');
		expect(ligne.donnees.email).toBe('');
		expect(ligne.donnees.domicile).toBe('');
		expect(ligne.donnees.situation).toBe('P');
		expect(ligne.donnees.im).toBeNull();
		expect(ligne.classeId).toBe('c1');
		expect(ligne.avertissements.length).toBeGreaterThan(0);
	});

	it('rejette une ligne sans nom ni prénom et ignore les lignes vides', () => {
		const tableur = lireTableur(
			'eleves.csv',
			Buffer.from('Nom;Prenom\n;Jean\n;\nRAKOTO;Jean\n', 'utf8')
		);
		const lignes = preparerLignes(tableur, { classes });
		expect(lignes).toHaveLength(2);
		expect(lignes[0].erreurs).toContain('Nom manquant');
		expect(lignes[1].erreurs).toEqual([]);
	});

	it('impose la classe passée en option', () => {
		const tableur = lireTableur(
			'eleves.csv',
			Buffer.from('Nom;Prenom;Classe\nRAKOTO;Jean;Inconnue\n', 'utf8')
		);
		const [ligne] = preparerLignes(tableur, { classes, classeIdForcee: 'c1' });
		expect(ligne.classeId).toBe('c1');
		expect(ligne.avertissements.some((a) => a.includes('Classe'))).toBe(false);
	});
});
