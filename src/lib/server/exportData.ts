/**
 * Exports tableur (Excel / CSV) de toutes les données du logiciel.
 *
 * Chaque export est décrit une seule fois dans `EXPORTS`, puis chargé par
 * `chargerExport(id, { anneeId, classeId })`. Les données sont scopées à
 * l'année scolaire active ; les exports marqués `parClasse` acceptent en plus
 * un filtre sur une classe.
 */

import { prisma } from './prisma';
import { COLONNES } from './eleveImport';
import { ecrireCsv, ecrireXlsx, ecrireXlsxFeuilles, type FeuilleAEcrire } from './tableur';
import { chargerElevesExport } from './eleveExport';
import { formatClasseNom } from '$lib/utils';

export type FormatExport = 'xlsx' | 'csv';

export type ExportId =
	| 'eleves'
	| 'classes'
	| 'resultats'
	| 'enseignants'
	| 'surveillants'
	| 'personnels'
	| 'comptes'
	| 'matieres'
	| 'cours'
	| 'notes'
	| 'absences'
	| 'retards'
	| 'incidents'
	| 'rapports'
	| 'absencesProf'
	| 'pointages'
	| 'presences'
	| 'edt'
	| 'salles'
	| 'activites';

export type GroupeExport =
	| 'Scolarité'
	| 'Vie scolaire'
	| 'Personnel & comptes'
	| 'Organisation'
	| 'Système';

export type DefinitionExport = {
	id: ExportId;
	titre: string;
	description: string;
	groupe: GroupeExport;
	/** L'export peut être restreint à une classe. */
	parClasse: boolean;
};

export const EXPORTS: DefinitionExport[] = [
	{
		id: 'eleves',
		titre: 'Élèves',
		description: 'Fiches complètes des élèves',
		groupe: 'Scolarité',
		parClasse: true
	},
	{
		id: 'classes',
		titre: 'Classes',
		description: 'Classes, effectifs et titulaires',
		groupe: 'Scolarité',
		parClasse: false
	},
	{
		id: 'resultats',
		titre: 'Résultats & délibérations',
		description: 'Résultats de fin d’année',
		groupe: 'Scolarité',
		parClasse: true
	},
	{
		id: 'notes',
		titre: 'Notes',
		description: 'Notes par classe et matière',
		groupe: 'Scolarité',
		parClasse: true
	},
	{
		id: 'matieres',
		titre: 'Matières',
		description: 'Catalogue des matières',
		groupe: 'Scolarité',
		parClasse: false
	},
	{
		id: 'cours',
		titre: 'Cours',
		description: 'Cours, enseignants et coefficients',
		groupe: 'Scolarité',
		parClasse: true
	},
	{
		id: 'absences',
		titre: 'Absences des élèves',
		description: 'Absences avec justificatif',
		groupe: 'Vie scolaire',
		parClasse: true
	},
	{
		id: 'retards',
		titre: 'Retards des élèves',
		description: 'Retards avec durée et motif',
		groupe: 'Vie scolaire',
		parClasse: true
	},
	{
		id: 'incidents',
		titre: 'Incidents',
		description: 'Incidents signalés',
		groupe: 'Vie scolaire',
		parClasse: true
	},
	{
		id: 'rapports',
		titre: 'Rapports de surveillance',
		description: 'Rapports de surveillance',
		groupe: 'Vie scolaire',
		parClasse: true
	},
	{
		id: 'presences',
		titre: 'Présences par séance',
		description: 'Pointage par séance',
		groupe: 'Vie scolaire',
		parClasse: true
	},
	{
		id: 'enseignants',
		titre: 'Enseignants',
		description: 'Enseignants et statistiques',
		groupe: 'Personnel & comptes',
		parClasse: false
	},
	{
		id: 'surveillants',
		titre: 'Surveillants',
		description: 'Surveillants et statistiques',
		groupe: 'Personnel & comptes',
		parClasse: false
	},
	{
		id: 'personnels',
		titre: 'Personnels',
		description: 'Personnel administratif et technique',
		groupe: 'Personnel & comptes',
		parClasse: false
	},
	{
		id: 'comptes',
		titre: 'Comptes utilisateurs',
		description: 'Comptes, rôles et statuts',
		groupe: 'Personnel & comptes',
		parClasse: false
	},
	{
		id: 'pointages',
		titre: 'Pointages des cours',
		description: 'Heures prévues / effectuées',
		groupe: 'Personnel & comptes',
		parClasse: true
	},
	{
		id: 'absencesProf',
		titre: 'Absences des enseignants',
		description: 'Absences des enseignants',
		groupe: 'Personnel & comptes',
		parClasse: true
	},
	{
		id: 'edt',
		titre: 'Emplois du temps',
		description: 'Emplois du temps',
		groupe: 'Organisation',
		parClasse: true
	},
	{
		id: 'salles',
		titre: 'Salles',
		description: 'Salles et capacités',
		groupe: 'Organisation',
		parClasse: false
	},
	{
		id: 'activites',
		titre: 'Journal d’activité',
		description: 'Historique des actions',
		groupe: 'Système',
		parClasse: false
	}
];

export function trouverExport(id: string): DefinitionExport | undefined {
	return EXPORTS.find((e) => e.id === id);
}

export type DonneesExport = {
	entetes: string[];
	lignes: (string | number | null)[][];
	libelle: string;
	nombre: number;
};

/* ------------------------------------------------------------------ */
/* Utilitaires                                                         */
/* ------------------------------------------------------------------ */

function dateIso(date: Date | null | undefined): string {
	return date ? date.toISOString().slice(0, 10) : '';
}

function dateHeure(date: Date | null | undefined): string {
	return date ? date.toISOString().slice(0, 16).replace('T', ' ') : '';
}

function ouiNon(valeur: boolean | null | undefined): string {
	return valeur ? 'oui' : 'non';
}

function libelleNiveau(niveau: number): string {
	return niveau === 0 ? '2nde' : niveau === 1 ? '1ère' : niveau === 2 ? 'Tle' : String(niveau);
}

function nomPersonne(personne: { name: string; lastname: string }): string {
	return `${personne.name} ${personne.lastname}`.trim();
}

function estParClasse(id: ExportId): boolean {
	return EXPORTS.find((e) => e.id === id)?.parClasse ?? false;
}

/* ------------------------------------------------------------------ */
/* Chargement des inscriptions (élève → classe pour l'année)           */
/* ------------------------------------------------------------------ */

type InscriptionChargee = {
	eleveId: string;
	classeId: string | null;
	classeNom: string;
	im: string;
	nom: string;
	prenom: string;
	serie: string;
	resultat: string;
	dateNaissance: Date;
	sexe: string;
};

async function chargerInscriptions(
	anneeId: string,
	classeId: string | null
): Promise<{ parEleve: Map<string, InscriptionChargee>; liste: InscriptionChargee[] }> {
	const inscriptions = await prisma.inscription.findMany({
		where: { anneeId, ...(classeId ? { classeId } : {}) },
		include: {
			eleve: { include: { personne: true } },
			classe: { select: { id: true, niveau: true, nom: true } }
		}
	});

	const liste: InscriptionChargee[] = inscriptions.map((i) => ({
		eleveId: i.eleveId,
		classeId: i.classeId,
		classeNom: i.classe ? formatClasseNom(i.classe.niveau, i.classe.nom) : '',
		im: i.eleve.im ?? '',
		nom: i.eleve.personne.name,
		prenom: i.eleve.personne.lastname,
		serie: i.eleve.serie ?? '',
		resultat:
			i.resultat === 'ADMIS' ? 'Admis' : i.resultat === 'AJOURNE' ? 'Ajourné' : 'En attente',
		dateNaissance: i.eleve.dateNaissance,
		sexe: i.eleve.sexe ?? ''
	}));

	liste.sort(
		(a, b) =>
			a.classeNom.localeCompare(b.classeNom, 'fr') ||
			`${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`, 'fr')
	);

	return { parEleve: new Map(liste.map((i) => [i.eleveId, i])), liste };
}

/* ------------------------------------------------------------------ */
/* Chargeurs par type                                                  */
/* ------------------------------------------------------------------ */

async function chargerEleves(anneeId: string, classeId: string | null): Promise<DonneesExport> {
	const donnees = await chargerElevesExport({ anneeId, classeId });
	return {
		entetes: COLONNES.map((c) => c.entete),
		lignes: donnees.lignes as (string | number | null)[][],
		libelle: donnees.libelleClasse,
		nombre: donnees.nombre
	};
}

async function chargerClasses(anneeId: string): Promise<DonneesExport> {
	const classes = await prisma.classe.findMany({
		where: { anneeId },
		include: { titulaire: { include: { personne: true } } }
	});
	classes.sort(
		(a, b) =>
			a.niveau - b.niveau ||
			formatClasseNom(a.niveau, a.nom).localeCompare(formatClasseNom(b.niveau, b.nom), 'fr')
	);

	return {
		entetes: ['Classe', 'Niveau', 'Série', 'Capacité', 'Effectif', 'Titulaire'],
		lignes: classes.map((c) => [
			formatClasseNom(c.niveau, c.nom),
			libelleNiveau(c.niveau),
			c.serie ?? '',
			c.capacite ?? '',
			c.elevesCount,
			c.titulaire ? nomPersonne(c.titulaire.personne) : ''
		]),
		libelle: 'Classes',
		nombre: classes.length
	};
}

async function chargerResultats(anneeId: string, classeId: string | null): Promise<DonneesExport> {
	const { liste } = await chargerInscriptions(anneeId, classeId);
	return {
		entetes: ['Classe', 'IM', 'Nom', 'Prénom(s)', 'Série', 'Résultat'],
		lignes: liste.map((i) => [i.classeNom, i.im, i.nom, i.prenom, i.serie, i.resultat]),
		libelle: classeId ? 'Résultats' : 'Résultats — toutes les classes',
		nombre: liste.length
	};
}

async function chargerEnseignants(): Promise<DonneesExport> {
	const profs = await prisma.professeur.findMany({
		include: {
			personne: true,
			classesTitulaire: { select: { niveau: true, nom: true } },
			_count: { select: { cours: true } }
		}
	});
	profs.sort((a, b) => nomPersonne(a.personne).localeCompare(nomPersonne(b.personne), 'fr'));
	return {
		entetes: [
			'Nom',
			'Prénom(s)',
			'Email',
			'Téléphone',
			'Matières',
			'Classes titulaires',
			'Cours',
			'Absences',
			'Retards',
			'Incidents'
		],
		lignes: profs.map((p) => [
			p.personne.name,
			p.personne.lastname,
			p.personne.email,
			p.personne.phone,
			p.matiere.join(', '),
			p.classesTitulaire.map((c) => formatClasseNom(c.niveau, c.nom)).join(', '),
			p._count.cours,
			p.absences,
			p.retards,
			p.incidents
		]),
		libelle: 'Enseignants',
		nombre: profs.length
	};
}

async function chargerSurveillants(): Promise<DonneesExport> {
	const surveillants = await prisma.surveillant.findMany({ include: { personne: true } });
	surveillants.sort((a, b) => nomPersonne(a.personne).localeCompare(nomPersonne(b.personne), 'fr'));
	return {
		entetes: [
			'Nom',
			'Prénom(s)',
			'Email',
			'Téléphone',
			'Poste',
			'Absences',
			'Retards',
			'Incidents'
		],
		lignes: surveillants.map((s) => [
			s.personne.name,
			s.personne.lastname,
			s.personne.email,
			s.personne.phone,
			s.poste,
			s.absences,
			s.retards,
			s.incidents
		]),
		libelle: 'Surveillants',
		nombre: surveillants.length
	};
}

async function chargerPersonnels(): Promise<DonneesExport> {
	const personnels = await prisma.personnel.findMany({ include: { personne: true } });
	personnels.sort((a, b) => nomPersonne(a.personne).localeCompare(nomPersonne(b.personne), 'fr'));
	return {
		entetes: ['Nom', 'Prénom(s)', 'Email', 'Téléphone', 'Poste'],
		lignes: personnels.map((p) => [
			p.personne.name,
			p.personne.lastname,
			p.personne.email,
			p.personne.phone,
			p.poste ?? ''
		]),
		libelle: 'Personnels',
		nombre: personnels.length
	};
}

async function chargerComptes(): Promise<DonneesExport> {
	const comptes = await prisma.compte.findMany({
		include: { personne: true },
		orderBy: { dateCreation: 'desc' }
	});
	return {
		entetes: ['Matricule', 'Rôle', 'Statut', 'Nom', 'Prénom(s)', 'Email', 'Date de création'],
		lignes: comptes.map((c) => [
			c.matricule,
			c.role,
			c.statut,
			c.personne.name,
			c.personne.lastname,
			c.personne.email,
			dateIso(c.dateCreation)
		]),
		libelle: 'Comptes',
		nombre: comptes.length
	};
}

async function chargerMatieres(anneeId: string): Promise<DonneesExport> {
	const matieres = await prisma.matiere.findMany({
		where: { anneeId },
		orderBy: { nom: 'asc' }
	});
	return {
		entetes: ['Matière', 'Couleur'],
		lignes: matieres.map((m) => [m.nom, m.couleur ?? '']),
		libelle: 'Matières',
		nombre: matieres.length
	};
}

async function chargerCours(anneeId: string, classeId: string | null): Promise<DonneesExport> {
	const cours = await prisma.cours.findMany({
		where: { anneeId, ...(classeId ? { classeId } : {}) },
		include: {
			classe: { select: { niveau: true, nom: true } },
			matiere: { select: { nom: true } },
			professeur: { include: { personne: true } },
			_count: { select: { notes: true, seances: true } }
		}
	});
	cours.sort(
		(a, b) =>
			formatClasseNom(a.classe.niveau, a.classe.nom).localeCompare(
				formatClasseNom(b.classe.niveau, b.classe.nom),
				'fr'
			) || a.matiere.nom.localeCompare(b.matiere.nom, 'fr')
	);
	return {
		entetes: ['Classe', 'Matière', 'Enseignant', 'Coefficient', 'Nb notes', 'Nb séances'],
		lignes: cours.map((c) => [
			formatClasseNom(c.classe.niveau, c.classe.nom),
			c.matiere.nom,
			nomPersonne(c.professeur.personne),
			c.coefficient,
			c._count.notes,
			c._count.seances
		]),
		libelle: 'Cours',
		nombre: cours.length
	};
}

async function chargerNotes(anneeId: string, classeId: string | null): Promise<DonneesExport> {
	const notes = await prisma.note.findMany({
		where: {
			cours: { anneeId, ...(classeId ? { classeId } : {}) }
		},
		include: {
			eleve: { include: { personne: true } },
			cours: {
				include: {
					classe: { select: { niveau: true, nom: true } },
					matiere: { select: { nom: true } }
				}
			},
			examen: { select: { nom: true } },
			sousExamen: { select: { nom: true } }
		},
		orderBy: [{ date: 'asc' }]
	});
	return {
		entetes: [
			'Classe',
			'IM',
			'Nom',
			'Prénom(s)',
			'Matière',
			'Examen',
			'Sous-examen',
			'Libellé',
			'Note',
			'Coefficient',
			'Date'
		],
		lignes: notes.map((n) => [
			formatClasseNom(n.cours.classe.niveau, n.cours.classe.nom),
			n.eleve.im ?? '',
			n.eleve.personne.name,
			n.eleve.personne.lastname,
			n.cours.matiere.nom,
			n.examen?.nom ?? '',
			n.sousExamen?.nom ?? '',
			n.libelle ?? '',
			n.valeur,
			n.coefficient,
			dateIso(n.date)
		]),
		libelle: classeId ? 'Notes' : 'Notes — toutes les classes',
		nombre: notes.length
	};
}

async function chargerAbsences(anneeId: string, classeId: string | null): Promise<DonneesExport> {
	const { parEleve } = await chargerInscriptions(anneeId, classeId);
	const absences = await prisma.absence.findMany({
		where: { eleveId: { in: [...parEleve.keys()] } },
		include: { eleve: { include: { personne: true } } },
		orderBy: [{ date: 'desc' }]
	});
	return {
		entetes: ['Classe', 'IM', 'Nom', 'Prénom(s)', 'Date', 'Justifiée', 'Motif'],
		lignes: absences.map((a) => {
			const ins = parEleve.get(a.eleveId);
			return [
				ins?.classeNom ?? '',
				a.eleve.im ?? '',
				a.eleve.personne.name,
				a.eleve.personne.lastname,
				dateIso(a.date),
				ouiNon(a.justifie),
				a.motif ?? ''
			];
		}),
		libelle: 'Absences',
		nombre: absences.length
	};
}

async function chargerRetards(anneeId: string, classeId: string | null): Promise<DonneesExport> {
	const { parEleve } = await chargerInscriptions(anneeId, classeId);
	const retards = await prisma.retard.findMany({
		where: { eleveId: { in: [...parEleve.keys()] } },
		include: { eleve: { include: { personne: true } } },
		orderBy: [{ date: 'desc' }]
	});
	return {
		entetes: ['Classe', 'IM', 'Nom', 'Prénom(s)', 'Date', 'Durée', 'Justifié', 'Motif'],
		lignes: retards.map((r) => {
			const ins = parEleve.get(r.eleveId);
			return [
				ins?.classeNom ?? '',
				r.eleve.im ?? '',
				r.eleve.personne.name,
				r.eleve.personne.lastname,
				dateIso(r.date),
				r.duree,
				ouiNon(r.justifie),
				r.motif ?? ''
			];
		}),
		libelle: 'Retards',
		nombre: retards.length
	};
}

async function chargerIncidents(anneeId: string, classeId: string | null): Promise<DonneesExport> {
	const { parEleve } = await chargerInscriptions(anneeId, classeId);
	const incidents = await prisma.incident.findMany({
		where: {
			anneeId,
			eleveId: { in: [...parEleve.keys()] }
		},
		include: { eleve: { include: { personne: true } } },
		orderBy: [{ date: 'desc' }]
	});
	return {
		entetes: ['Classe', 'IM', 'Nom', 'Prénom(s)', 'Date', 'Type', 'Message', 'Auteur'],
		lignes: incidents.map((i) => {
			const ins = parEleve.get(i.eleveId);
			return [
				ins?.classeNom ?? '',
				i.eleve.im ?? '',
				i.eleve.personne.name,
				i.eleve.personne.lastname,
				dateIso(i.date),
				i.type,
				i.message,
				i.auteur
			];
		}),
		libelle: 'Incidents',
		nombre: incidents.length
	};
}

async function chargerRapports(anneeId: string, classeId: string | null): Promise<DonneesExport> {
	const { parEleve } = await chargerInscriptions(anneeId, classeId);
	const rapports = await prisma.rapport.findMany({
		where: {
			anneeId,
			eleveId: { in: [...parEleve.keys()] }
		},
		include: { eleve: { include: { personne: true } } },
		orderBy: [{ date: 'desc' }]
	});
	return {
		entetes: ['Classe', 'IM', 'Nom', 'Prénom(s)', 'Date', 'Type', 'Auteur', 'Message'],
		lignes: rapports.map((r) => {
			const ins = parEleve.get(r.eleveId);
			return [
				ins?.classeNom ?? '',
				r.eleve.im ?? '',
				r.eleve.personne.name,
				r.eleve.personne.lastname,
				dateIso(r.date),
				r.type,
				r.auteur,
				r.message ?? ''
			];
		}),
		libelle: 'Rapports',
		nombre: rapports.length
	};
}

async function chargerPresences(anneeId: string, classeId: string | null): Promise<DonneesExport> {
	const presences = await prisma.presenceEleve.findMany({
		where: {
			seance: {
				anneeId,
				...(classeId ? { cours: { classeId } } : {})
			}
		},
		include: {
			eleve: { include: { personne: true } },
			seance: {
				include: {
					cours: {
						include: {
							classe: { select: { niveau: true, nom: true } },
							matiere: { select: { nom: true } }
						}
					}
				}
			}
		},
		orderBy: [{ heureMarquage: 'desc' }]
	});
	return {
		entetes: [
			'Date séance',
			'Classe',
			'Matière',
			'IM',
			'Nom',
			'Prénom(s)',
			'Statut',
			'Commentaire'
		],
		lignes: presences.map((p) => [
			dateHeure(p.seance.dateDebut),
			formatClasseNom(p.seance.cours.classe.niveau, p.seance.cours.classe.nom),
			p.seance.cours.matiere.nom,
			p.eleve.im ?? '',
			p.eleve.personne.name,
			p.eleve.personne.lastname,
			p.statut,
			p.commentaire ?? ''
		]),
		libelle: 'Présences',
		nombre: presences.length
	};
}

async function chargerPointages(anneeId: string, classeId: string | null): Promise<DonneesExport> {
	const pointages = await prisma.pointage.findMany({
		where: { anneeId, ...(classeId ? { classeId } : {}) },
		include: {
			classe: { select: { niveau: true, nom: true } },
			cours: { include: { matiere: { select: { nom: true } } } },
			professeur: { include: { personne: true } }
		},
		orderBy: [{ date: 'desc' }]
	});
	return {
		entetes: [
			'Date',
			'Classe',
			'Matière',
			'Enseignant',
			'Heures prévues',
			'Heures effectuées',
			'Heures manquées',
			'Cause incomplet'
		],
		lignes: pointages.map((p) => {
			const prevues = p.heuresPrevues ?? 0;
			const manquees = Math.max(0, prevues - p.heuresEffectuees);
			return [
				dateHeure(p.date),
				formatClasseNom(p.classe.niveau, p.classe.nom),
				p.cours.matiere.nom,
				p.professeur ? nomPersonne(p.professeur.personne) : '',
				p.heuresPrevues ?? '',
				p.heuresEffectuees,
				Number(manquees.toFixed(2)),
				p.causeIncomplet ?? ''
			];
		}),
		libelle: 'Pointages',
		nombre: pointages.length
	};
}

async function chargerAbsencesProf(
	anneeId: string,
	classeId: string | null
): Promise<DonneesExport> {
	const absences = await prisma.absenceProf.findMany({
		where: { anneeId, ...(classeId ? { classeId } : {}) },
		include: {
			professeur: { include: { personne: true } },
			cours: { include: { matiere: { select: { nom: true } } } },
			pointage: true
		},
		orderBy: [{ date: 'desc' }]
	});
	const classes = await prisma.classe.findMany({
		where: { anneeId },
		select: { id: true, niveau: true, nom: true }
	});
	const nomsClasses = new Map(classes.map((c) => [c.id, formatClasseNom(c.niveau, c.nom)]));
	return {
		entetes: ['Date', 'Enseignant', 'Matière', 'Classe', 'Justifiée', 'Motif', 'Heures manquées'],
		lignes: absences.map((a) => {
			const manquees =
				a.pointage?.heuresPrevues != null
					? Math.max(0, a.pointage.heuresPrevues - a.pointage.heuresEffectuees)
					: '';
			return [
				dateIso(a.date),
				nomPersonne(a.professeur.personne),
				a.cours?.matiere.nom ?? '',
				a.classeId ? (nomsClasses.get(a.classeId) ?? '') : '',
				ouiNon(a.justifie),
				a.motif ?? '',
				manquees === '' ? '' : Number(manquees.toFixed(2))
			];
		}),
		libelle: 'Absences enseignants',
		nombre: absences.length
	};
}

const ORDRE_JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

async function chargerEdt(anneeId: string, classeId: string | null): Promise<DonneesExport> {
	const edts = await prisma.emploiDuTemps.findMany({
		where: { anneeId, ...(classeId ? { classeId } : {}) },
		include: {
			classe: { select: { niveau: true, nom: true } },
			seances: {
				include: {
					cours: {
						include: {
							matiere: { select: { nom: true } },
							professeur: { include: { personne: true } }
						}
					},
					salle: { select: { nom: true, num: true } }
				}
			}
		}
	});

	const lignes: (string | number | null)[][] = [];
	for (const edt of edts) {
		const classeNom = formatClasseNom(edt.classe.niveau, edt.classe.nom);
		const seances = [...edt.seances].sort(
			(a, b) =>
				(ORDRE_JOURS.indexOf(a.jour.toLowerCase()) === -1
					? 99
					: ORDRE_JOURS.indexOf(a.jour.toLowerCase())) -
					(ORDRE_JOURS.indexOf(b.jour.toLowerCase()) === -1
						? 99
						: ORDRE_JOURS.indexOf(b.jour.toLowerCase())) || a.heureDebut.localeCompare(b.heureDebut)
		);
		for (const s of seances) {
			lignes.push([
				classeNom,
				s.jour,
				s.heureDebut,
				s.heureFin,
				s.cours.matiere.nom,
				nomPersonne(s.cours.professeur.personne),
				s.salle ? `${s.salle.num} — ${s.salle.nom}` : ''
			]);
		}
	}
	return {
		entetes: ['Classe', 'Jour', 'Heure début', 'Heure fin', 'Matière', 'Enseignant', 'Salle'],
		lignes,
		libelle: 'Emplois du temps',
		nombre: lignes.length
	};
}

async function chargerSalles(): Promise<DonneesExport> {
	const salles = await prisma.salle.findMany({ orderBy: { num: 'asc' } });
	return {
		entetes: ['N°', 'Nom', 'Capacité', 'Occupée'],
		lignes: salles.map((s) => [s.num, s.nom, s.capacite, ouiNon(s.occupe)]),
		libelle: 'Salles',
		nombre: salles.length
	};
}

async function chargerActivites(): Promise<DonneesExport> {
	const activites = await prisma.activite.findMany({
		include: { compte: { include: { personne: true } } },
		orderBy: { createdAt: 'desc' },
		take: 10000
	});
	return {
		entetes: ['Date', 'Matricule', 'Rôle', 'Utilisateur', 'Action', 'Description', 'IP'],
		lignes: activites.map((a) => [
			dateHeure(a.createdAt),
			a.compte.matricule,
			a.compte.role,
			nomPersonne(a.compte.personne),
			a.action,
			a.description,
			a.ipAddress ?? ''
		]),
		libelle: 'Journal d’activité',
		nombre: activites.length
	};
}

/* ------------------------------------------------------------------ */
/* Point d'entrée                                                      */
/* ------------------------------------------------------------------ */

export async function chargerExport(
	id: ExportId,
	options: { anneeId: string; classeId?: string | null }
): Promise<DonneesExport> {
	const anneeId = options.anneeId;
	const classeId = estParClasse(id) ? (options.classeId ?? null) : null;

	switch (id) {
		case 'eleves':
			return chargerEleves(anneeId, classeId);
		case 'classes':
			return chargerClasses(anneeId);
		case 'resultats':
			return chargerResultats(anneeId, classeId);
		case 'enseignants':
			return chargerEnseignants();
		case 'surveillants':
			return chargerSurveillants();
		case 'personnels':
			return chargerPersonnels();
		case 'comptes':
			return chargerComptes();
		case 'matieres':
			return chargerMatieres(anneeId);
		case 'cours':
			return chargerCours(anneeId, classeId);
		case 'notes':
			return chargerNotes(anneeId, classeId);
		case 'absences':
			return chargerAbsences(anneeId, classeId);
		case 'retards':
			return chargerRetards(anneeId, classeId);
		case 'incidents':
			return chargerIncidents(anneeId, classeId);
		case 'rapports':
			return chargerRapports(anneeId, classeId);
		case 'presences':
			return chargerPresences(anneeId, classeId);
		case 'pointages':
			return chargerPointages(anneeId, classeId);
		case 'absencesProf':
			return chargerAbsencesProf(anneeId, classeId);
		case 'edt':
			return chargerEdt(anneeId, classeId);
		case 'salles':
			return chargerSalles();
		case 'activites':
			return chargerActivites();
	}
}

/** Nom de fichier sûr, sans accents ni caractères interdits. */
export function nomFichierExport(
	id: ExportId,
	libelleClasse: string | null,
	annee: string,
	format: FormatExport
): string {
	const parties: string[] = [id];
	const slugClasse = libelleClasse ? libreSlug(libelleClasse) : '';
	if (slugClasse) parties.push(slugClasse);
	parties.push(libreSlug(annee));
	return `${parties.join('-')}.${format}`;
}

function libreSlug(valeur: string): string {
	return valeur
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[^a-zA-Z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.toLowerCase();
}

export function construireFichier(
	donnees: DonneesExport,
	format: FormatExport,
	titre = 'Donnees'
): Buffer {
	if (format === 'csv') {
		const contenu = '\uFEFF' + ecrireCsv(donnees.entetes, donnees.lignes);
		return Buffer.from(contenu, 'utf8');
	}
	const nomFeuille = titre.slice(0, 31);
	return ecrireXlsx(donnees.entetes, donnees.lignes, nomFeuille);
}

/** Charge tous les exports de l'année dans un classeur Excel multi-feuilles. */
export async function chargerClasseurComplet(options: {
	anneeId: string;
	classeId?: string | null;
}): Promise<FeuilleAEcrire[]> {
	const resultats = await Promise.all(
		EXPORTS.map(async (definition) => ({
			definition,
			donnees: await chargerExport(definition.id, {
				anneeId: options.anneeId,
				classeId: definition.parClasse ? (options.classeId ?? null) : null
			})
		}))
	);
	return resultats.map(({ definition, donnees }) => ({
		nom: definition.titre,
		entetes: donnees.entetes,
		lignes: donnees.lignes
	}));
}

/** Écrit le classeur complet (toutes les feuilles d'export). */
export function construireClasseurComplet(feuilles: FeuilleAEcrire[]): Buffer {
	return ecrireXlsxFeuilles(feuilles);
}

export function nomFichierComplet(libelleClasse: string | null, annee: string): string {
	const parties = ['donnees'];
	const slugClasse = libelleClasse ? libreSlug(libelleClasse) : '';
	if (slugClasse) parties.push(slugClasse);
	parties.push(libreSlug(annee));
	return `${parties.join('-')}.xlsx`;
}
