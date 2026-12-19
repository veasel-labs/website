import process from "node:process";

const EXTERNAL_LINKS = [
  // Community & enterprise adoption journeys
  {
    label: "Veasel GitHub repo",
    url: "https://github.com/veasel-labs/veasel",
  },
  {
    label: "Enterprise adoption issue template",
    url: "https://github.com/veasel-labs/veasel/issues/new?template=enterprise-adoption.yml",
  },
  {
    label: "Veasel GitHub Discussions",
    url: "https://github.com/veasel-labs/veasel/discussions",
  },
  {
    label: "Veasel Discord invite",
    url: "https://discord.gg/bR5VyATgka",
  },
  {
    label: "GitHub Sponsors",
    url: "https://github.com/sponsors/ulises-jeremias",
  },

  // veasel-self-hosted deep-linked primitives
  {
    label: "veasel-self-hosted repo",
    url: "https://github.com/veasel-labs/veasel-self-hosted",
  },
  {
    label: "Dockerfile",
    url: "https://github.com/veasel-labs/veasel-self-hosted/blob/main/Dockerfile",
  },
  {
    label: "Dockerfile.runner",
    url: "https://github.com/veasel-labs/veasel-self-hosted/blob/main/Dockerfile.runner",
  },
  {
    label: "docker-compose.yml",
    url: "https://github.com/veasel-labs/veasel-self-hosted/blob/main/docker-compose.yml",
  },
  {
    label: "docker-compose.caddy.yml",
    url: "https://github.com/veasel-labs/veasel-self-hosted/blob/main/docker-compose.caddy.yml",
  },
  {
    label: "Caddyfile",
    url: "https://github.com/veasel-labs/veasel-self-hosted/blob/main/Caddyfile",
  },
  {
    label: "scripts/quickstart.sh",
    url: "https://github.com/veasel-labs/veasel-self-hosted/blob/main/scripts/quickstart.sh",
  },
  {
    label: "deploy/helm/veasel/Chart.yaml",
    url: "https://github.com/veasel-labs/veasel-self-hosted/blob/main/deploy/helm/veasel/Chart.yaml",
  },
  {
    label: "deploy/helm/veasel/values.yaml",
    url: "https://github.com/veasel-labs/veasel-self-hosted/blob/main/deploy/helm/veasel/values.yaml",
  },
  {
    label: "deploy/helm/veasel/templates/backup-cronjob.yaml",
    url: "https://github.com/veasel-labs/veasel-self-hosted/blob/main/deploy/helm/veasel/templates/backup-cronjob.yaml",
  },
  {
    label: "deploy/opentofu/aws/main.tf",
    url: "https://github.com/veasel-labs/veasel-self-hosted/blob/main/deploy/opentofu/aws/main.tf",
  },
  {
    label: "deploy/opentofu/aws/examples/basic/main.tf",
    url: "https://github.com/veasel-labs/veasel-self-hosted/blob/main/deploy/opentofu/aws/examples/basic/main.tf",
  },
  {
    label: "deploy/opentofu/aws/README.md",
    url: "https://github.com/veasel-labs/veasel-self-hosted/blob/main/deploy/opentofu/aws/README.md",
  },
  {
    label: "deploy/gitops/argocd/application.yaml",
    url: "https://github.com/veasel-labs/veasel-self-hosted/blob/main/deploy/gitops/argocd/application.yaml",
  },
  {
    label: "deploy/gitops/flux/helmrelease.yaml",
    url: "https://github.com/veasel-labs/veasel-self-hosted/blob/main/deploy/gitops/flux/helmrelease.yaml",
  },
  {
    label: "deploy/homelab/docker-compose.tailscale.yml",
    url: "https://github.com/veasel-labs/veasel-self-hosted/blob/main/deploy/homelab/docker-compose.tailscale.yml",
  },
  {
    label: "deploy/homelab/casaos-app.yaml",
    url: "https://github.com/veasel-labs/veasel-self-hosted/blob/main/deploy/homelab/casaos-app.yaml",
  },
  {
    label: "systemd/veasel-server.service",
    url: "https://github.com/veasel-labs/veasel-self-hosted/blob/main/systemd/veasel-server.service",
  },
  {
    label: "systemd/veasel-node.service",
    url: "https://github.com/veasel-labs/veasel-self-hosted/blob/main/systemd/veasel-node.service",
  },
  {
    label: "deploy/observability/docker-compose.observability.yml",
    url: "https://github.com/veasel-labs/veasel-self-hosted/blob/main/deploy/observability/docker-compose.observability.yml",
  },
  {
    label: "deploy/observability/grafana-veasel-dashboard.json",
    url: "https://github.com/veasel-labs/veasel-self-hosted/blob/main/deploy/observability/grafana-veasel-dashboard.json",
  },
  {
    label: "scripts/backup-restore.sh",
    url: "https://github.com/veasel-labs/veasel-self-hosted/blob/main/scripts/backup-restore.sh",
  },

  // Upstream competitor repos cited on /compare/
  {
    label: "Orca upstream pinned tree",
    url: "https://github.com/stablyai/orca/tree/96ed773b",
  },
  {
    label: "Paperclip upstream pinned tree",
    url: "https://github.com/paperclipai/paperclip/tree/7433fcca",
  },
  {
    label: "Paperclip Companies upstream pinned tree",
    url: "https://github.com/paperclipai/companies/tree/514503bf",
  },
  {
    label: "T3 Code upstream repo",
    url: "https://github.com/pingdotgg/t3code",
  },
  {
    label: "Munder Difflin upstream repo",
    url: "https://github.com/HarnessMD/munder-difflin",
  },
  {
    label: "Multica upstream repo",
    url: "https://github.com/multica-ai/multica",
  },
];

const TIMEOUT_MS = 10000;
const CONCURRENCY = 4;

async function checkUrl(entry) {
  const headers = {
    "User-Agent": "veasel-website-link-check/1.0 (+https://www.veasel.dev)",
    Accept: "text/html,application/xhtml+xml,*/*;q=0.8",
  };

  const attempt = async (method) => {
    const res = await fetch(entry.url, {
      method,
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    await res.body?.cancel();
    return res.status;
  };

  let status = await attempt("HEAD");
  if (status === 405 || status === 403) {
    status = await attempt("GET");
  }

  const ok = status >= 200 && status < 400;
  return { ...entry, status, ok };
}

async function run() {
  const results = [];
  let cursor = 0;

  async function worker() {
    while (cursor < EXTERNAL_LINKS.length) {
      const idx = cursor;
      cursor += 1;
      const entry = EXTERNAL_LINKS[idx];
      try {
        results[idx] = await checkUrl(entry);
      } catch (err) {
        results[idx] = {
          ...entry,
          status: 0,
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        };
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, EXTERNAL_LINKS.length) }, () =>
      worker(),
    ),
  );

  const failures = results.filter((r) => !r.ok);
  for (const r of results) {
    const tag = r.ok ? `OK (${r.status})` : `FAIL (${r.status || "ERR"})`;
    const extra = r.error ? `: ${r.error}` : "";
    console.log(`[${tag}] ${r.label}: ${r.url}${extra}`);
  }

  if (failures.length > 0) {
    console.error(
      `\nExternal link check failed: ${failures.length} of ${results.length} URL(s) returned non-2xx/3xx or timed out.`,
    );
    process.exitCode = 1;
    return;
  }

  console.log(
    `\nChecked ${results.length} external link(s); all returned HTTP 2xx/3xx.`,
  );
}

run();
