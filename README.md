# Sentinel

Agent MCP pour gérer et afficher des issues GitHub.

## Description

Ce projet contient :
- un serveur MCP Node.js qui expose l'outil `fetch_github_issues`
- un dashboard Web simple pour consulter les issues GitHub d'un dépôt
- une configuration VS Code pour démarrer le serveur et le dashboard

## Fonctionnalités

- Appel d'API GitHub pour récupérer les dernières issues ouvertes
- Outil MCP `fetch_github_issues` avec les paramètres : `owner`, `repo`
- Dashboard natif HTML/CSS/JS qui affiche les issues via une API locale
- Gestion des erreurs réseau et des jetons GitHub

## Installation

1. Ouvrir le dossier du projet `sentinel`
2. Installer les dépendances :
   ```bash
   npm install
   ```
3. Copier `.env.example` en `.env` et renseigner le token GitHub :
   ```env
   GITHUB_TOKEN=ghp_xxx...
   ```

## Lancement du serveur MCP

Le serveur MCP peut être démarré :

- depuis VS Code avec la configuration `.vscode/mcp.json`
- ou manuellement depuis le terminal :
  ```bash
  npm start
  ```

Ce serveur expose l'outil `fetch_github_issues` via MCP.

## Utilisation de l'outil

L'outil attend deux paramètres :
- `owner` : le propriétaire du dépôt GitHub
- `repo` : le nom du dépôt GitHub

Exemple :

- `owner=microsoft`
- `repo=vscode`

## Dashboard

Le dashboard est servi par `dashboard_server.js`.

Pour le lancer :

```bash
node dashboard_server.js
```

Puis ouvrir :

```text
http://localhost:8080
```

Le dashboard utilise l'API locale :

```text
/api/issues?owner=microsoft&repo=vscode
```

## Notes

- Ne jamais committer le fichier `.env`
- Le token GitHub est stocké localement dans `.env`
- Le dashboard et l'outil utilisent des appels asynchrones avec gestion d'erreur
