const statusEl = document.getElementById('status');
const issuesEl = document.getElementById('issues');
const ownerInput = document.getElementById('owner');
const repoInput = document.getElementById('repo');
const refreshButton = document.getElementById('refresh');

function createText(text) {
  return document.createTextNode(text);
}

function setStatus(text, isError = false) {
  statusEl.textContent = text;
  statusEl.style.color = isError ? '#fda4af' : '#a5f3fc';
}

function createIssueCard(issue) {
  const card = document.createElement('article');
  card.className = 'issue-card';

  const top = document.createElement('div');
  top.className = 'issue-top';

  const title = document.createElement('h2');
  title.className = 'issue-title';
  const link = document.createElement('a');
  link.href = issue.html_url;
  link.target = '_blank';
  link.className = 'link';
  link.textContent = `#${issue.number} ${issue.title}`;
  title.appendChild(link);

  const meta = document.createElement('span');
  meta.className = 'issue-meta';
  meta.textContent = `${issue.state.toUpperCase()} · ${issue.user} · ${new Date(issue.created_at).toLocaleString()}`;

  top.appendChild(title);
  top.appendChild(meta);

  const body = document.createElement('p');
  body.className = 'issue-body';
  body.textContent = issue.html_url;

  card.appendChild(top);
  card.appendChild(body);

  return card;
}

async function fetchIssues(owner, repo) {
  setStatus('Chargement en cours...', false);
  issuesEl.innerHTML = '';

  try {
    const response = await fetch(`/api/issues?owner=${encodeURIComponent(owner)}&repo=${encodeURIComponent(repo)}`);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Erreur inconnue');
    }

    if (!Array.isArray(data.issues)) {
      throw new Error('Réponse serveur invalide.');
    }

    if (data.issues.length === 0) {
      setStatus('Aucune issue trouvée.', false);
      return;
    }

    data.issues.forEach((issue) => {
      issuesEl.appendChild(createIssueCard(issue));
    });

    setStatus(`${data.issues.length} issues récupérées.`, false);
  } catch (error) {
    setStatus(error.message, true);
  }
}

refreshButton.addEventListener('click', () => {
  fetchIssues(ownerInput.value.trim(), repoInput.value.trim());
});

fetchIssues(ownerInput.value.trim(), repoInput.value.trim());
