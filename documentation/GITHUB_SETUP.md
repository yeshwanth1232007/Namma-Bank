# NOVA BANK — GitHub Collaboration & Repository Setup Guide

Target Repository: `https://github.com/YUKTA2907/Banking-Management-System` (Public)

> **Environment Note:** `git` and `gh` CLIs were not detected on the local system `PATH` during generation, and no GitHub Personal Access Token was configured. Below are the exact commands and manual steps to initialize, branch, push, and invite collaborators cleanly using your authenticated GitHub account.

---

## 1. Initialize Git & Configure Remote

Open a terminal where Git is installed (e.g., Git Bash or VS Code Terminal after installing Git for Windows):

```bash
cd "C:\Users\Vinayak Pattar\Sarvam-Ripple\demo-repo\Banking-Management-System"

git init -b main
git remote add origin https://github.com/YUKTA2907/Banking-Management-System.git
```

Verify `.gitignore` excludes `node_modules/`, `dist/`, `.env`, `coverage/`, and secret files:

```bash
git status
```

---

## 2. Create Initial Commit & Feature Branches

```bash
# Initial commit on main
git add .
git commit -m "chore: initialize NOVA BANK online banking management system"

# Organize into meaningful feature branches
git checkout -b feature/authentication
git checkout -b feature/customer-dashboard main
git checkout -b feature/admin-dashboard main
git checkout -b feature/testing-documentation main

# Return to main for pushing
git checkout main
```

---

## 3. Push to GitHub

Authenticate with GitHub (`gh auth login` or Git Credential Manager) using the authorized account (`YUKTA2907` or a collaborator with push access), then push:

```bash
git push -u origin main
git push origin feature/authentication feature/customer-dashboard feature/admin-dashboard feature/testing-documentation
```

*(If pushing from `YUKTA2907`'s account and the repository does not yet exist, create a **Public** repository named `Banking-Management-System` without initializing a README on GitHub first.)*

---

## 4. Invite Team Collaborators (Manual Step on GitHub)

As repository owner (`YUKTA2907`), open:
`https://github.com/YUKTA2907/Banking-Management-System/settings/access`

Click **Add people** and invite:
1. **Yeshwanth**: `yeshwanth1232007`
2. **Shashank**: `Shashank-1221`
3. **Vinayak**: `pattarvinayak935-glitch`

Each team member must accept their GitHub email/notification invitation to gain push access.
