import { readFile } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.DASHBOARD_PORT || 8080);
const FETCH_TIMEOUT_MS = 10000;

function getGithubToken() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    throw new Error('La variable d\'environnement GITHUB_TOKEN n\'est pas définie.');
  }
  return token;
}

function sendJson(res, status, body) {
  const payload = JSON.stringify(body, null, 2);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload)
  });
  res.end(payload);
}

function sendAsset(res, contentType, buffer) {
  res.writeHead(200, {
    'Content-Type': contentType,
    'Content-Length': buffer.length
  });
  res.end(buffer);
}

async function readStaticFile(relativePath) {
  const filePath = path.join(__dirname, relativePath);
  return readFile(filePath);
}

async function fetchGithubIssues(owner, repo) {
  if (!owner || !repo) {
    throw new Error('Les paramètres owner et repo sont requis.');
  }

  const token = getGithubToken();
  const encodedOwner = encodeURIComponent(owner);
  const encodedRepo = encodeURIComponent(repo);
  const url = `https://api.github.com/repos/${encodedOwner}/${encodedRepo}/issues?per_page=10&state=open&sort=created&direction=desc`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'User-Agent': 'sentinel-dashboard'
      },
      signal: controller.signal
    });

    if (response.status === 404) {
      throw new Error('Dépôt introuvable.');
    }

    if (response.status === 401) {
      throw new Error('Bad credentials : vérifie ton token GitHub.');
    }

    if (response.status === 403) {
      throw new Error('Accès refusé ou limite de requêtes atteinte.');
    }

    if (!response.ok) {
      throw new Error(`Erreur GitHub ${response.status} : ${response.statusText}`);
    }

    const issues = await response.json();
    if (!Array.isArray(issues)) {
      throw new Error('Réponse GitHub inattendue.');
    }

    return issues.map((issue) => ({
      id: issue.id,
      number: issue.number,
      title: issue.title,
      state: issue.state,
      html_url: issue.html_url,
      created_at: issue.created_at,
      updated_at: issue.updated_at,
      user: issue.user?.login || null
    }));
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('Timeout lors de l\'appel à l\'API GitHub.');
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function handleApiIssues(req, res, url) {
  const owner = url.searchParams.get('owner');
  const repo = url.searchParams.get('repo');

  if (!owner || !repo) {
    return sendJson(res, 400, { error: 'owner et repo sont requis.' });
  }

  try {
    const issues = await fetchGithubIssues(owner, repo);
    sendJson(res, 200, { issues });
  } catch (error) {
    sendJson(res, 500, { error: error.message });
  }
}

async function handler(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === 'GET' && url.pathname === '/') {
    const html = await readStaticFile('dashboard.html');
    return sendAsset(res, 'text/html; charset=utf-8', html);
  }

  if (req.method === 'GET' && url.pathname === '/dashboard.js') {
    const js = await readStaticFile('dashboard.js');
    return sendAsset(res, 'application/javascript; charset=utf-8', js);
  }

  if (req.method === 'GET' && url.pathname === '/dashboard.css') {
    const css = await readStaticFile('dashboard.css');
    return sendAsset(res, 'text/css; charset=utf-8', css);
  }

  if (req.method === 'GET' && url.pathname === '/api/issues') {
    return handleApiIssues(req, res, url);
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Route non trouvée.');
}

const server = http.createServer((req, res) => {
  handler(req, res).catch((error) => {
    console.error('Erreur serveur :', error);
    sendJson(res, 500, { error: 'Erreur interne du serveur.' });
  });
});

server.listen(PORT, () => {
  console.log(`Dashboard démarré sur http://localhost:${PORT}`);
  console.log('Requête issues : /api/issues?owner=microsoft&repo=vscode');
});
