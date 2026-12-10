import fs from 'node:fs';
import path from 'node:path';

const REPO_OWNER = 'YUKTA2907';
const REPO_NAME = 'Banking-Management-System';
const COLLABORATORS = ['yeshwanth1232007', 'Shashank-1221', 'pattarvinayak935-glitch'];
const FEATURE_BRANCHES = [
  'feature/customer-dashboard',
  'feature/admin-dashboard',
  'feature/authentication',
  'feature/testing-documentation',
];

const GITHUB_TOKEN = process.env.GITHUB_TOKEN || process.argv[2];

if (!GITHUB_TOKEN) {
  console.error('ERROR: GitHub Personal Access Token required.');
  console.log('Usage:');
  console.log('  $env:GITHUB_TOKEN="ghp_..."; node scripts/push_to_github.mjs');
  console.log('Or:');
  console.log('  node scripts/push_to_github.mjs ghp_...');
  process.exit(1);
}

const ROOT_DIR = process.cwd();
const EXCLUDE_DIRS = new Set([
  'node_modules',
  'dist',
  '.git',
  'coverage',
  'playwright-report',
  'test-results',
]);
const EXCLUDE_FILES = new Set(['.env', '.env.local', '.env.production.local']);

function collectFiles(dirPath, list = []) {
  for (const entry of fs.readdirSync(dirPath)) {
    const fullPath = path.join(dirPath, entry);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      if (!EXCLUDE_DIRS.has(entry)) collectFiles(fullPath, list);
    } else {
      if (!EXCLUDE_FILES.has(entry) && !entry.endsWith('.pem') && !entry.endsWith('.key')) {
        list.push({
          fullPath,
          relPath: path.relative(ROOT_DIR, fullPath).replace(/\\/g, '/'),
        });
      }
    }
  }
  return list;
}

async function ghApi(endpoint, options = {}) {
  const res = await fetch(`https://api.github.com${endpoint}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'NOVA-BANK-GitHub-Uploader',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(options.headers || {}),
    },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(`GitHub API ${res.status} ${endpoint}: ${body.message || res.statusText}`);
    err.status = res.status;
    throw err;
  }
  return body;
}

async function main() {
  const authUser = await ghApi('/user');
  console.log(`Authenticated as GitHub user: ${authUser.login}`);

  // Check if target repository exists
  let repoExists = true;
  try {
    await ghApi(`/repos/${REPO_OWNER}/${REPO_NAME}`);
  } catch (err) {
    if (err.status === 404) repoExists = false;
    else throw err;
  }

  if (!repoExists) {
    if (authUser.login.toLowerCase() === REPO_OWNER.toLowerCase()) {
      console.log(`Creating public repository ${REPO_OWNER}/${REPO_NAME}...`);
      await ghApi('/user/repos', {
        method: 'POST',
        body: JSON.stringify({
          name: REPO_NAME,
          description: 'NOVA BANK — Online Banking Management System (React, Vite, Tailwind, Supabase)',
          private: false,
          auto_init: false,
        }),
      });
    } else {
      throw new Error(
        `Repository https://github.com/${REPO_OWNER}/${REPO_NAME} does not exist yet, and current token belongs to ${authUser.login}. Please have ${REPO_OWNER} create the public repository and add ${authUser.login} as a collaborator (or run with ${REPO_OWNER}'s token).`
      );
    }
  }

  const files = collectFiles(ROOT_DIR);
  console.log(`Uploading ${files.length} files (secrets & build artifacts excluded)...`);

  const treeItems = [];
  for (const file of files) {
    const contentB64 = fs.readFileSync(file.fullPath).toString('base64');
    const blob = await ghApi(`/repos/${REPO_OWNER}/${REPO_NAME}/git/blobs`, {
      method: 'POST',
      body: JSON.stringify({ content: contentB64, encoding: 'base64' }),
    });
    treeItems.push({
      path: file.relPath,
      mode: '100644',
      type: 'blob',
      sha: blob.sha,
    });
  }

  let parentShas = [];
  try {
    const mainRef = await ghApi(`/repos/${REPO_OWNER}/${REPO_NAME}/git/ref/heads/main`);
    parentShas = [mainRef.object.sha];
  } catch {
    // Empty repository — initial commit has no parents
  }

  const tree = await ghApi(`/repos/${REPO_OWNER}/${REPO_NAME}/git/trees`, {
    method: 'POST',
    body: JSON.stringify({ tree: treeItems }),
  });

  const commit = await ghApi(`/repos/${REPO_OWNER}/${REPO_NAME}/git/commits`, {
    method: 'POST',
    body: JSON.stringify({
      message: 'feat: NOVA BANK Online Banking Management System with 4 role portals, tests & documentation',
      tree: tree.sha,
      parents: parentShas,
    }),
  });

  if (parentShas.length === 0) {
    await ghApi(`/repos/${REPO_OWNER}/${REPO_NAME}/git/refs`, {
      method: 'POST',
      body: JSON.stringify({ ref: 'refs/heads/main', sha: commit.sha }),
    });
  } else {
    await ghApi(`/repos/${REPO_OWNER}/${REPO_NAME}/git/refs/heads/main`, {
      method: 'PATCH',
      body: JSON.stringify({ sha: commit.sha }),
    });
  }

  for (const branch of FEATURE_BRANCHES) {
    try {
      await ghApi(`/repos/${REPO_OWNER}/${REPO_NAME}/git/refs`, {
        method: 'POST',
        body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: commit.sha }),
      });
    } catch {
      // Branch already exists
    }
  }

  if (authUser.login.toLowerCase() === REPO_OWNER.toLowerCase()) {
    for (const user of COLLABORATORS) {
      try {
        await ghApi(`/repos/${REPO_OWNER}/${REPO_NAME}/collaborators/${user}`, {
          method: 'PUT',
          body: JSON.stringify({ permission: 'push' }),
        });
        console.log(`Invited collaborator: ${user}`);
      } catch (err) {
        console.warn(`Could not invite ${user}: ${err.message}`);
      }
    }
  }

  console.log(`\nDone! Repository live at: https://github.com/${REPO_OWNER}/${REPO_NAME}`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
