import { describe, expect, it } from 'vitest';
import {
	ecrireCsv,
	ecrireXlsx,
	ecrireXlsxFeuilles,
	lireClasseur,
	lireCsv,
	lireTableur,
	lireXlsx
} from './tableur';

const entetes = ['Nom', 'Prenom(s)', 'Date de naissance', 'Email', 'Domicile'];
const lignes = [
	['RAKOTO', 'Jean', '2010-05-12', 'jean.rakoto@example.com', 'Lot II M 12 Bis'],
	['RANDRIA "La Grande"', 'Soa; Marie', '2011-01-03', '', 'Ambohipo\nlot 4'],
	['ZAFY', 'Hery', '2009-12-31', 'hery@example.com', '']
];

describe('CSV', () => {
	it('relit ce qui a été écrit (accents, guillemets, séparateurs, sauts de ligne)', () => {
		const csv = ecrireCsv(entetes, lignes);
		expect(csv.startsWith('\uFEFF')).toBe(true);
		const relu = lireCsv(csv);
		expect(relu[0]).toEqual(entetes);
		expect(relu.slice(1)).toEqual(lignes);
	});

	it('détecte la virgule comme séparateur', () => {
		const relu = lireCsv('Nom,Prenom\nRAKOTO,Jean\n');
		expect(relu).toEqual([
			['Nom', 'Prenom'],
			['RAKOTO', 'Jean']
		]);
	});
});

describe('XLSX', () => {
	it('relit ce qui a été écrit y compris les caractères spéciaux', () => {
		const xlsx = ecrireXlsx(entetes, lignes);
		const relu = lireXlsx(xlsx);
		expect(relu[0]).toEqual(entetes);
		// La dernière cellule vide d'une ligne est omise par le XLSX.
		expect(relu[1]).toEqual(lignes[0]);
		expect(relu[2]).toEqual(lignes[1]);
		expect(relu[3]).toEqual(lignes[2].slice(0, -1));
	});

	it('lireTableur complète les lignes à la largeur des en-têtes', () => {
		const xlsx = ecrireXlsx(entetes, lignes);
		const tableur = lireTableur('eleves.xlsx', xlsx);
		expect(tableur.lignes).toEqual(lignes);
	});

	it('lireTableur reconnaît l’extension et normalise les lignes vides', () => {
		const xlsx = ecrireXlsx(
			['Nom', 'Prenom'],
			[
				['RAKOTO', 'Jean'],
				['', ''],
				['ZAFY', 'Hery']
			]
		);
		const tableur = lireTableur('eleves.xlsx', xlsx);
		expect(tableur.entetes).toEqual(['Nom', 'Prenom']);
		expect(tableur.lignes).toEqual([
			['RAKOTO', 'Jean'],
			['ZAFY', 'Hery']
		]);
	});

	it('lireTableur lit un CSV avec BOM', () => {
		const tableur = lireTableur('eleves.csv', Buffer.from(ecrireCsv(['Nom'], [['ÉLÈVE']]), 'utf8'));
		expect(tableur.entetes).toEqual(['Nom']);
		expect(tableur.lignes).toEqual([['ÉLÈVE']]);
	});

	it('refuse le format .xls avec un message explicite', () => {
		expect(() => lireTableur('ancien.xls', Buffer.from('x'))).toThrow(/\.xls/);
	});

	it('écrit et relit un classeur multi-feuilles (noms nettoyés et dédupliqués)', () => {
		const classeur = ecrireXlsxFeuilles([
			{ nom: 'Notes', entetes: ['Élève', 'Note'], lignes: [['RAKOTO', 12]] },
			{ nom: 'Absences', entetes: ['Date'], lignes: [['2026-01-05']] },
			{ nom: 'Notes', entetes: ['Colonne'], lignes: [['doublon']] }
		]);
		const feuilles = lireClasseur('donnees.xlsx', classeur);
		expect(feuilles.map((f) => f.nom)).toEqual(['Notes', 'Absences', 'Notes (2)']);
		expect(feuilles[0].tableur.lignes).toEqual([['RAKOTO', '12']]);
		expect(feuilles[2].tableur.lignes).toEqual([['doublon']]);
	});
});
