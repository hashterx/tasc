/**
 * Lecture / écriture de tableurs (CSV et XLSX) sans dépendance externe.
 *
 * L'application n'embarque pas de bibliothèque de tableur : ce module fournit
 * le strict nécessaire pour l'import et l'export des élèves :
 *  - CSV : analyse tolérante (`;`, `,` ou tabulation, guillemets, BOM, CRLF) ;
 *  - XLSX : lecture d'un classeur Office Open XML (zip + XML via `node:zlib`)
 *    et écriture d'un classeur minimal lisible par Excel / LibreOffice / Sheets.
 *
 * Les valeurs renvoyées sont toujours des chaînes : la conversion (dates,
 * nombres, booléens) est faite par la couche métier (`eleveImport.ts`).
 */

import { inflateRawSync, deflateRawSync } from 'node:zlib';

export type Tableur = {
	entetes: string[];
	lignes: string[][];
};

export const EXTENSIONS_ACCEPTEES = ['.csv', '.xlsx', '.xlsm', '.txt'];

/* ------------------------------------------------------------------ */
/* CSV                                                                 */
/* ------------------------------------------------------------------ */

/** Devine le séparateur le plus probable d'une ligne d'en-tête. */
function devinerSeparateur(texte: string): string {
	const premiereLigne = texte.split(/\r?\n/, 1)[0] ?? '';
	const candidats = [';', ',', '\t', '|'];
	let meilleur = ';';
	let meilleurScore = -1;
	for (const sep of candidats) {
		// On compte le séparateur *hors* guillemets.
		let score = 0;
		let entreGuillemets = false;
		for (const c of premiereLigne) {
			if (c === '"') entreGuillemets = !entreGuillemets;
			else if (c === sep && !entreGuillemets) score++;
		}
		if (score > meilleurScore) {
			meilleurScore = score;
			meilleur = sep;
		}
	}
	return meilleurScore > 0 ? meilleur : ';';
}

/** Découpe un CSV en lignes de cellules (guillemets, séparateurs, retours). */
export function lireCsv(contenu: string): string[][] {
	const texte = contenu.replace(/^\uFEFF/, '');
	const sep = devinerSeparateur(texte);
	const lignes: string[][] = [];
	let cellule = '';
	let ligne: string[] = [];
	let entreGuillemets = false;

	for (let i = 0; i < texte.length; i++) {
		const c = texte[i];

		if (entreGuillemets) {
			if (c === '"') {
				if (texte[i + 1] === '"') {
					cellule += '"';
					i++;
				} else {
					entreGuillemets = false;
				}
			} else {
				cellule += c;
			}
			continue;
		}

		if (c === '"') {
			entreGuillemets = true;
		} else if (c === sep) {
			ligne.push(cellule);
			cellule = '';
		} else if (c === '\n' || c === '\r') {
			if (c === '\r' && texte[i + 1] === '\n') i++;
			ligne.push(cellule);
			lignes.push(ligne);
			ligne = [];
			cellule = '';
		} else {
			cellule += c;
		}
	}

	if (cellule.length > 0 || ligne.length > 0) {
		ligne.push(cellule);
		lignes.push(ligne);
	}

	return lignes;
}

/** Sérialise en CSV lisible par Excel (BOM UTF-8, séparateur `;`). */
export function ecrireCsv(entetes: string[], lignes: (string | number | null)[][]): string {
	const echapper = (v: string | number | null): string => {
		const s = v === null || v === undefined ? '' : String(v);
		return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
	};
	const tout = [entetes, ...lignes].map((l) => l.map(echapper).join(';')).join('\r\n');
	return `\uFEFF${tout}\r\n`;
}

/* ------------------------------------------------------------------ */
/* ZIP (lecture / écriture minimale)                                   */
/* ------------------------------------------------------------------ */

const SIG_LOCAL = 0x04034b50;
const SIG_CENTRAL = 0x02014b50;
const SIG_EOCD = 0x06054b50;

function lireZip(buf: Buffer): Map<string, Buffer> {
	const fichiers = new Map<string, Buffer>();

	// Recherche du répertoire central (End Of Central Directory) en fin de fichier.
	let eocd = -1;
	const limite = Math.max(0, buf.length - 66_000);
	for (let i = buf.length - 22; i >= limite; i--) {
		if (buf.readUInt32LE(i) === SIG_EOCD) {
			eocd = i;
			break;
		}
	}
	if (eocd < 0) throw new Error('Fichier XLSX illisible (archive zip invalide)');

	const nbEntrees = buf.readUInt16LE(eocd + 10);
	let offset = buf.readUInt32LE(eocd + 16);

	for (let n = 0; n < nbEntrees; n++) {
		if (offset + 46 > buf.length || buf.readUInt32LE(offset) !== SIG_CENTRAL) break;
		const methode = buf.readUInt16LE(offset + 10);
		const tailleCompressee = buf.readUInt32LE(offset + 20);
		const longueurNom = buf.readUInt16LE(offset + 28);
		const longueurExtra = buf.readUInt16LE(offset + 30);
		const longueurCommentaire = buf.readUInt16LE(offset + 32);
		const offsetLocal = buf.readUInt32LE(offset + 42);
		const nom = buf.toString('utf8', offset + 46, offset + 46 + longueurNom);

		if (offsetLocal + 30 <= buf.length && buf.readUInt32LE(offsetLocal) === SIG_LOCAL) {
			const nomLocal = buf.readUInt16LE(offsetLocal + 26);
			const extraLocal = buf.readUInt16LE(offsetLocal + 28);
			const debut = offsetLocal + 30 + nomLocal + extraLocal;
			const brut = buf.subarray(debut, debut + tailleCompressee);
			try {
				fichiers.set(nom, methode === 0 ? Buffer.from(brut) : inflateRawSync(brut));
			} catch {
				// Entrée illisible : on l'ignore, les autres restent exploitables.
			}
		}

		offset += 46 + longueurNom + longueurExtra + longueurCommentaire;
	}

	return fichiers;
}

let tableCrc: Uint32Array | null = null;

function crc32(buf: Buffer): number {
	if (!tableCrc) {
		tableCrc = new Uint32Array(256);
		for (let n = 0; n < 256; n++) {
			let c = n;
			for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
			tableCrc[n] = c >>> 0;
		}
	}
	let crc = 0xffffffff;
	for (let i = 0; i < buf.length; i++) crc = tableCrc[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
	return (crc ^ 0xffffffff) >>> 0;
}

function ecrireZip(fichiers: { nom: string; contenu: Buffer }[]): Buffer {
	const morceaux: Buffer[] = [];
	const centraux: Buffer[] = [];
	let offset = 0;
	const maintenant = new Date();
	const heure = (maintenant.getHours() << 11) | (maintenant.getMinutes() << 5) | 1;
	const date =
		((maintenant.getFullYear() - 1980) << 9) |
		((maintenant.getMonth() + 1) << 5) |
		maintenant.getDate();

	for (const fichier of fichiers) {
		const nom = Buffer.from(fichier.nom, 'utf8');
		const compresse = deflateRawSync(fichier.contenu);
		const crc = crc32(fichier.contenu);

		const local = Buffer.alloc(30);
		local.writeUInt32LE(SIG_LOCAL, 0);
		local.writeUInt16LE(20, 4);
		local.writeUInt16LE(0, 6);
		local.writeUInt16LE(8, 8);
		local.writeUInt16LE(heure, 10);
		local.writeUInt16LE(date, 12);
		local.writeUInt32LE(crc, 14);
		local.writeUInt32LE(compresse.length, 18);
		local.writeUInt32LE(fichier.contenu.length, 22);
		local.writeUInt16LE(nom.length, 26);
		local.writeUInt16LE(0, 28);

		morceaux.push(local, nom, compresse);

		const central = Buffer.alloc(46);
		central.writeUInt32LE(SIG_CENTRAL, 0);
		central.writeUInt16LE(20, 4);
		central.writeUInt16LE(20, 6);
		central.writeUInt16LE(0, 8);
		central.writeUInt16LE(8, 10);
		central.writeUInt16LE(heure, 12);
		central.writeUInt16LE(date, 14);
		central.writeUInt32LE(crc, 16);
		central.writeUInt32LE(compresse.length, 20);
		central.writeUInt32LE(fichier.contenu.length, 24);
		central.writeUInt16LE(nom.length, 28);
		central.writeUInt16LE(0, 30);
		central.writeUInt16LE(0, 32);
		central.writeUInt16LE(0, 34);
		central.writeUInt16LE(0, 36);
		central.writeUInt32LE(0, 38);
		central.writeUInt32LE(offset, 42);

		centraux.push(central, nom);
		offset += local.length + nom.length + compresse.length;
	}

	const repertoire = Buffer.concat(centraux);
	const eocd = Buffer.alloc(22);
	eocd.writeUInt32LE(SIG_EOCD, 0);
	eocd.writeUInt16LE(0, 4);
	eocd.writeUInt16LE(0, 6);
	eocd.writeUInt16LE(fichiers.length, 8);
	eocd.writeUInt16LE(fichiers.length, 10);
	eocd.writeUInt32LE(repertoire.length, 12);
	eocd.writeUInt32LE(offset, 16);
	eocd.writeUInt16LE(0, 20);

	return Buffer.concat([...morceaux, repertoire, eocd]);
}

/* ------------------------------------------------------------------ */
/* XML helpers                                                         */
/* ------------------------------------------------------------------ */

function decoderXml(s: string): string {
	return s
		.replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
		.replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&apos;/g, "'")
		.replace(/&amp;/g, '&');
}

function encoderXml(s: string): string {
	return (
		s
			.replace(/&/g, '&amp;')
			.replace(/</g, '&lt;')
			.replace(/>/g, '&gt;')
			.replace(/"/g, '&quot;')
			.replace(/'/g, '&apos;')
			// Caractères de contrôle interdits en XML 1.0.
			// eslint-disable-next-line no-control-regex
			.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
	);
}

function texteDesBalises(xml: string): string {
	let out = '';
	const re = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
	let m: RegExpExecArray | null;
	while ((m = re.exec(xml))) out += decoderXml(m[1]);
	return out;
}

/** Colonne d'une référence de cellule (`C12` → 2, base zéro). */
function colonneDeRef(ref: string): number {
	const lettres = /^([A-Z]+)/.exec(ref)?.[1] ?? 'A';
	let n = 0;
	for (const c of lettres) n = n * 26 + (c.charCodeAt(0) - 64);
	return n - 1;
}

function lettresDeColonne(index: number): string {
	let n = index + 1;
	let out = '';
	while (n > 0) {
		const reste = (n - 1) % 26;
		out = String.fromCharCode(65 + reste) + out;
		n = Math.floor((n - 1) / 26);
	}
	return out;
}

/* ------------------------------------------------------------------ */
/* XLSX lecture                                                        */
/* ------------------------------------------------------------------ */

function lireSharedStrings(fichiers: Map<string, Buffer>): string[] {
	const fichier = fichiers.get('xl/sharedStrings.xml');
	if (!fichier) return [];
	const xml = fichier.toString('utf8');
	const valeurs: string[] = [];
	const re = /<si>([\s\S]*?)<\/si>/g;
	let m: RegExpExecArray | null;
	while ((m = re.exec(xml))) valeurs.push(texteDesBalises(m[1]));
	return valeurs;
}

/** Feuilles d'un classeur, dans l'ordre déclaré par `workbook.xml`. */
function feuillesDuClasseur(fichiers: Map<string, Buffer>): { nom: string; chemin: string }[] {
	const classeur = fichiers.get('xl/workbook.xml')?.toString('utf8') ?? '';
	const rels = fichiers.get('xl/_rels/workbook.xml.rels')?.toString('utf8') ?? '';
	const feuilles: { nom: string; chemin: string }[] = [];

	const reFeuille = /<sheet\b([^>]*)\/?>/g;
	let m: RegExpExecArray | null;
	while ((m = reFeuille.exec(classeur))) {
		const attributs = m[1] ?? '';
		const nom = decoderXml(/name="([^"]*)"/.exec(attributs)?.[1] ?? 'Feuille');
		const rid = /r:id="([^"]+)"/.exec(attributs)?.[1];
		let chemin = '';
		if (rid) {
			const cible = new RegExp(`<Relationship[^>]*Id="${rid}"[^>]*Target="([^"]+)"`).exec(
				rels
			)?.[1];
			if (cible) {
				const candidat = cible.startsWith('/') ? cible.slice(1) : `xl/${cible}`;
				if (fichiers.has(candidat)) chemin = candidat;
			}
		}
		if (chemin) feuilles.push({ nom, chemin });
	}

	if (feuilles.length === 0) {
		// Repli : feuilles présentes dans l'archive, triées par numéro.
		const candidates = [...fichiers.keys()]
			.filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n))
			.sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
		for (const chemin of candidates) {
			feuilles.push({ nom: `Feuille ${feuilles.length + 1}`, chemin });
		}
	}
	return feuilles;
}

function lireFeuilleXml(xml: string, partagees: string[]): string[][] {
	const lignes: string[][] = [];

	const reLigne = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
	let mLigne: RegExpExecArray | null;
	let numeroLigne = 0;

	while ((mLigne = reLigne.exec(xml))) {
		const contenu = mLigne[1];
		const cellules: string[] = [];

		const reCellule = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
		let mCellule: RegExpExecArray | null;
		let position = 0;

		while ((mCellule = reCellule.exec(contenu))) {
			const attributs = mCellule[1] ?? '';
			const corps = mCellule[2] ?? '';
			const ref = /r="([A-Z]+\d+)"/.exec(attributs)?.[1];
			const index = ref ? colonneDeRef(ref) : position;
			position = index + 1;

			const type = /t="([^"]+)"/.exec(attributs)?.[1] ?? 'n';
			let valeur: string;

			if (type === 's') {
				const idx = parseInt(/<v>([\s\S]*?)<\/v>/.exec(corps)?.[1] ?? '', 10);
				valeur = Number.isNaN(idx) ? '' : (partagees[idx] ?? '');
			} else if (type === 'inlineStr') {
				valeur = texteDesBalises(corps);
			} else if (type === 'str' || type === 'e') {
				valeur = decoderXml(/<v>([\s\S]*?)<\/v>/.exec(corps)?.[1] ?? '');
			} else if (type === 'b') {
				valeur = /<v>\s*1\s*<\/v>/.test(corps) ? '1' : '0';
			} else {
				const brut = /<v>([\s\S]*?)<\/v>/.exec(corps)?.[1];
				valeur = brut === undefined ? '' : decoderXml(brut).trim();
			}

			while (cellules.length < index) cellules.push('');
			cellules[index] = valeur;
		}

		// Les lignes vides (mise en forme seule) sont ignorées.
		if (cellules.some((c) => c.trim() !== '')) lignes.push(cellules);
		numeroLigne++;
	}

	// Une feuille « à trous » peut sauter des numéros de ligne : on garde
	// l'ordre tel quel, l'important est de ne pas perdre de contenu.
	void numeroLigne;
	return lignes;
}

export type FeuilleXlsx = { nom: string; lignes: string[][] };

/** Lit toutes les feuilles d'un classeur XLSX, dans leur ordre d'origine. */
export function lireXlsxFeuilles(buf: Buffer): FeuilleXlsx[] {
	const fichiers = lireZip(buf);
	const partagees = lireSharedStrings(fichiers);
	const feuilles = feuillesDuClasseur(fichiers);
	if (feuilles.length === 0) throw new Error('Aucune feuille de calcul trouvée dans le classeur');

	return feuilles.map(({ nom, chemin }) => {
		const xml = fichiers.get(chemin)!.toString('utf8');
		return { nom, lignes: lireFeuilleXml(xml, partagees) };
	});
}

/** Lit la première feuille d'un classeur XLSX et renvoie ses lignes sous forme de texte. */
export function lireXlsx(buf: Buffer): string[][] {
	return lireXlsxFeuilles(buf)[0]?.lignes ?? [];
}

/* ------------------------------------------------------------------ */
/* XLSX écriture                                                       */
/* ------------------------------------------------------------------ */

export type FeuilleAEcrire = {
	nom: string;
	entetes: string[];
	lignes: (string | number | null)[][];
};

/** Nettoie un nom d'onglet (31 caractères max, caractères interdits retirés). */
function nomFeuilleValide(nom: string, utilises: Set<string>, rang: number): string {
	const base =
		(nom || `Feuille ${rang}`)
			.replace(/[[\]:*?/\\]/g, ' ')
			.replace(/\s+/g, ' ')
			.trim()
			.slice(0, 31) || `Feuille ${rang}`;
	let candidat = base;
	let suffixe = 2;
	while (utilises.has(candidat.toLowerCase())) {
		const marque = ` (${suffixe++})`;
		candidat = base.slice(0, 31 - marque.length) + marque;
	}
	utilises.add(candidat.toLowerCase());
	return candidat;
}

/** Construit un classeur XLSX comportant une ou plusieurs feuilles. */
export function ecrireXlsxFeuilles(feuilles: FeuilleAEcrire[]): Buffer {
	if (feuilles.length === 0) throw new Error('Aucune feuille à écrire');

	const cellule = (v: string | number | null, ref: string): string => {
		if (v === null || v === undefined || v === '') return '';
		if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${ref}"><v>${v}</v></c>`;
		const texte = encoderXml(String(v));
		return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${texte}</t></is></c>`;
	};

	const nomsUtilises = new Set<string>();
	const noms = feuilles.map((f, i) => nomFeuilleValide(f.nom, nomsUtilises, i + 1));

	const balisesFeuilles: string[] = [];
	const relationsFeuilles: string[] = [];
	const overrides: string[] = [];
	const fichiers: { nom: string; contenu: Buffer }[] = [];

	feuilles.forEach((f, index) => {
		const toutes = [f.entetes, ...f.lignes];
		const xmlLignes = toutes
			.map((ligne, indexLigne) => {
				const r = indexLigne + 1;
				const cellules = ligne
					.map((valeur, indexColonne) => cellule(valeur, `${lettresDeColonne(indexColonne)}${r}`))
					.join('');
				return `<row r="${r}">${cellules}</row>`;
			})
			.join('');

		const xmlFeuille = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${xmlLignes}</sheetData></worksheet>`;

		const numero = index + 1;
		const chemin = `worksheets/sheet${numero}.xml`;
		balisesFeuilles.push(
			`<sheet name="${encoderXml(noms[index])}" sheetId="${numero}" r:id="rId${numero}"/>`
		);
		relationsFeuilles.push(
			`<Relationship Id="rId${numero}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="${chemin}"/>`
		);
		overrides.push(
			`<Override PartName="/xl/${chemin}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
		);
		fichiers.push({ nom: `xl/${chemin}`, contenu: Buffer.from(xmlFeuille, 'utf8') });
	});

	const classeur = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${balisesFeuilles.join('')}</sheets></workbook>`;

	const relsClasseur = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${relationsFeuilles.join('')}</Relationships>`;

	const relsRacine = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;

	const types = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${overrides.join('')}</Types>`;

	return ecrireZip([
		{ nom: '[Content_Types].xml', contenu: Buffer.from(types, 'utf8') },
		{ nom: '_rels/.rels', contenu: Buffer.from(relsRacine, 'utf8') },
		{ nom: 'xl/workbook.xml', contenu: Buffer.from(classeur, 'utf8') },
		{ nom: 'xl/_rels/workbook.xml.rels', contenu: Buffer.from(relsClasseur, 'utf8') },
		...fichiers
	]);
}

/** Construit un classeur XLSX à une feuille à partir de lignes de texte. */
export function ecrireXlsx(
	entetes: string[],
	lignes: (string | number | null)[][],
	nomFeuille = 'Eleves'
): Buffer {
	return ecrireXlsxFeuilles([{ nom: nomFeuille, entetes, lignes }]);
}

/* ------------------------------------------------------------------ */
/* Point d'entrée                                                      */
/* ------------------------------------------------------------------ */

function normaliserLignes(lignes: string[][]): Tableur {
	const propres = lignes.filter((l) => l.some((c) => (c ?? '').trim() !== ''));
	if (propres.length === 0) return { entetes: [], lignes: [] };

	const largeur = Math.max(...propres.map((l) => l.length));
	const completer = (l: string[]) => [...l, ...Array(largeur - l.length).fill('')];
	const entetes = completer(propres[0]).map((e) => (e ?? '').trim());

	return {
		entetes,
		lignes: propres.slice(1).map(completer)
	};
}

export type FeuilleTableur = { nom: string; tableur: Tableur };

/**
 * Lit toutes les feuilles d'un fichier CSV ou XLSX (un CSV compte comme une
 * feuille unique). Les feuilles vides sont retirées.
 */
export function lireClasseur(nomFichier: string, contenu: Buffer): FeuilleTableur[] {
	const extension = (nomFichier.match(/\.[^.]+$/)?.[0] ?? '').toLowerCase();

	if (extension === '.xls') {
		throw new Error(
			"Le format .xls (Excel 97-2003) n'est pas pris en charge : enregistrez le fichier en .xlsx ou .csv."
		);
	}

	if (extension === '.xlsx' || extension === '.xlsm') {
		return lireXlsxFeuilles(contenu)
			.map((f) => ({ nom: f.nom, tableur: normaliserLignes(f.lignes) }))
			.filter((f) => f.tableur.lignes.length > 0 || f.tableur.entetes.length > 0);
	}

	if (extension === '.csv' || extension === '.txt') {
		return [{ nom: 'CSV', tableur: normaliserLignes(lireCsv(contenu.toString('utf8'))) }].filter(
			(f) => f.tableur.entetes.length > 0
		);
	}

	// Extension inconnue : on tente le XLSX si le contenu commence par « PK », sinon CSV.
	const debut = contenu.subarray(0, 4);
	if (debut[0] === 0x50 && debut[1] === 0x4b) {
		return lireXlsxFeuilles(contenu)
			.map((f) => ({ nom: f.nom, tableur: normaliserLignes(f.lignes) }))
			.filter((f) => f.tableur.lignes.length > 0 || f.tableur.entetes.length > 0);
	}
	return [{ nom: 'CSV', tableur: normaliserLignes(lireCsv(contenu.toString('utf8'))) }].filter(
		(f) => f.tableur.entetes.length > 0
	);
}

/**
 * Lit un fichier CSV ou XLSX et renvoie les en-têtes + les lignes de la
 * première feuille.
 * @param nomFichier nom d'origine (utilisé pour l'extension)
 * @param contenu contenu binaire du fichier
 */
export function lireTableur(nomFichier: string, contenu: Buffer): Tableur {
	return lireClasseur(nomFichier, contenu)[0]?.tableur ?? { entetes: [], lignes: [] };
}
