---
description: "Quick commit with automatic formatting and conventional commit message"
---

You are creating a quick commit. This command formats code, generates a conventional commit message, and commits changes.

## Overview

1. **Check if new task** → create feature branch
2. Stage changes (or confirm staged changes)
3. Format code
4. Generate conventional commit message
5. Create commit

## Step 1: Check for New Task / Feature Branch

```bash
echo "Checking branch status..."

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    echo "Not a git repository"
    exit 1
fi

CURRENT_BRANCH=$(git branch --show-current)
echo "Current branch: $CURRENT_BRANCH"

if [ "$CURRENT_BRANCH" = "main" ] || [ "$CURRENT_BRANCH" = "master" ]; then
    TODAY=$(date +%d-%m-%Y)
    echo "Starting a new task? Suggested: feat/cnft-$TODAY"
fi
```

## Step 2: Check and Stage Changes

```bash
if git diff --quiet && git diff --cached --quiet; then
    echo "No changes to commit"
    exit 0
fi

git status --short

if git diff --cached --quiet; then
    git add -A
fi
```

## Step 3: Format Code

```bash
# Format TypeScript
if find . -type f \( -name "*.ts" -o -name "*.tsx" \) | head -1 | grep -q .; then
    npx prettier --write "**/*.{ts,tsx,json}" 2>/dev/null || true
fi

git add -u
```

## Step 4: Generate Conventional Commit Message

```bash
analyze_changes() {
    local diff_output=$(git diff --cached --name-status)
    local has_new=$(echo "$diff_output" | grep -c "^A" || true)
    local ts_files=$(echo "$diff_output" | grep -c "\.\(ts\|tsx\)$" || true)
    local doc_files=$(echo "$diff_output" | grep -c "\.md$" || true)

    if [ "$has_new" -gt 0 ]; then
        echo "feat"
    elif [ "$doc_files" -gt 0 ] && [ "$doc_files" = "$(echo "$diff_output" | wc -l)" ]; then
        echo "docs"
    else
        echo "fix"
    fi
}

COMMIT_TYPE=$(analyze_changes)
COMMIT_MSG="$COMMIT_TYPE: update cNFT skill files"
```

## Step 5: Create Commit

```bash
git commit -m "$COMMIT_MSG"

if [ $? -eq 0 ]; then
    echo "Commit created:"
    git log -1 --stat
    echo ""
    echo "Next: git push"
else
    echo "Commit failed"
    exit 1
fi
```

## Conventional Commit Types

| Type | When to Use |
|------|-------------|
| `feat` | New skill, agent, or command |
| `fix` | Bug fix in skill content |
| `docs` | Documentation update |
| `refactor` | Restructure without behavior change |
| `chore` | Build/tooling changes |

---

**Remember**: Quick commits help maintain momentum. For complex changes, use detailed commit messages.
