# Big Data Module Project: Movie Recommendation System

Système de recommandation de films, réalisé dans le cadre du module Big Data.

MongoDB stocke le catalogue, les utilisateurs et les évaluations. Neo4j stocke le graphe utilisateurs-films, sur lequel sont calculées les recommandations.

## Fonctionnalités

- Catalogue de films avec recherche, filtre par genre et pagination
- Ajout, modification et suppression d'évaluations
- Recommandations personnalisées par filtrage collaboratif, complétées par des films populaires si nécessaire
- Statistiques : nombre de films, d'utilisateurs et d'évaluations, genres populaires, films les mieux notés
- Affiches et résumés récupérés depuis l'API TMDB

## Technologies

Node.js, Express, MongoDB, Neo4j, HTML/CSS/JavaScript

## Installation

Prérequis : Node.js, MongoDB, Neo4j et une clé API TMDB.

```bash
git clone https://github.com/aymenbahiaoui/Big-Data-module-project.git
cd Big-Data-module-project
npm install
```

Copier `.env.example` vers `.env`, puis y renseigner ses propres valeurs.

Importer les données :

```bash
node scripts/importMongo.js
node scripts/importNeo4j.js
```

Lancer le serveur :

```bash
node server.js
```

L'application est disponible sur http://localhost:3000.

## API

| Méthode | Route | Description |
| --- | --- | --- |
| GET | `/api/movies?search=&genre=&page=` | Catalogue, recherche et filtre |
| GET | `/api/movies/genres` | Liste des genres |
| GET | `/api/movies/:id` | Détails d'un film |
| GET | `/api/users` | Liste des utilisateurs |
| GET | `/api/ratings/:userId` | Évaluations d'un utilisateur |
| POST | `/api/ratings` | Ajouter ou modifier une évaluation |
| DELETE | `/api/ratings/:userId/:movieId` | Supprimer une évaluation |
| GET | `/api/recommendations/:userId` | Recommandations d'un utilisateur |
| GET | `/api/stats` | Statistiques |
| GET | `/api/posters/:movieId` | Affiche et résumé TMDB |

## Données

Les fichiers du dossier `data/` suivent le format du jeu de données [MovieLens](https://grouplens.org/datasets/movielens/) de GroupLens.
