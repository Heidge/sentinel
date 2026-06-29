import dotenv from "dotenv";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";

dotenv.config();

const FETCH_TIMEOUT_MS = 10000;

function getGithubToken() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    throw new Error("La variable d'environnement GITHUB_TOKEN n'est pas définie.");
  }
  return token;
}

async function fetchGithubIssues(owner, repo) {
  if (!owner || !repo) {
    throw new Error("Les paramètres owner et repo sont requis.");
  }

  const token = getGithubToken();
  const encodedOwner = encodeURIComponent(owner);
  const encodedRepo = encodeURIComponent(repo);
  const url = `https://api.github.com/repos/${encodedOwner}/${encodedRepo}/issues?per_page=5&state=all&sort=created&direction=desc`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "User-Agent": "sentinel-mcp-server"
      },
      signal: controller.signal
    });

    if (response.status === 404) {
      throw new Error("Dépôt introuvable. Vérifiez owner et repo.");
    }

    if (response.status === 403) {
      throw new Error("Accès refusé ou limite de requêtes atteinte.");
    }

    if (!response.ok) {
      throw new Error(`Erreur GitHub ${response.status} : ${response.statusText}`);
    }

    const issues = await response.json();
    if (!Array.isArray(issues)) {
      throw new Error("Réponse GitHub inattendue.");
    }

    return issues.map((issue) => ({
      id: issue.id,
      number: issue.number,
      title: issue.title,
      state: issue.state,
      html_url: issue.html_url,
      created_at: issue.created_at,
      updated_at: issue.updated_at,
      user: {
        login: issue.user?.login || null
      }
    }));
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error("Timeout de la requête vers l'API GitHub.");
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

const server = new Server(
  { name: "sentinel-github-issues", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "fetch_github_issues",
      description: "Récupère les 5 dernières issues GitHub d'un dépôt public.",
      inputSchema: {
        type: "object",
        properties: {
          owner: { type: "string", description: "Le propriétaire du dépôt GitHub." },
          repo: { type: "string", description: "Le nom du dépôt GitHub." }
        },
        required: ["owner", "repo"]
      }
    }
  ]
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const toolName = request.params.name;

  if (toolName !== "fetch_github_issues") {
    return {
      content: [{ type: "text", text: `Outil inconnu : ${toolName}` }],
      isError: true
    };
  }

  try {
    const { owner, repo } = request.params.arguments ?? {};
    const issues = await fetchGithubIssues(owner, repo);
    return {
      content: [{ type: "text", text: JSON.stringify(issues, null, 2) }]
    };
  } catch (error) {
    return {
      content: [{ type: "text", text: `Erreur: ${error.message}` }],
      isError: true
    };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Serveur MCP Sentinel démarré sur stdio");
}

main().catch((error) => {
  console.error("Erreur fatale du serveur MCP:", error);
  process.exit(1);
});
