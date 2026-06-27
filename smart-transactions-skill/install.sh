#!/usr/bin/env bash

# install.sh — Installer for the Smart Transactions Agent Skill
# Copies the skill, agents, commands, and rules to the user's agent directory.

set -euo pipefail

# Default settings
TARGET_DIR="${HOME}/.claude"
DRY_RUN=false
PROJECT_LOCAL=false

# Print help message
show_help() {
    echo "Usage: ./install.sh [options]"
    echo ""
    echo "Options:"
    echo "  -p, --project      Install locally in the current project directory (.agents/)"
    echo "  -t, --target DIR   Specify a custom target directory (default: ~/.claude)"
    echo "  -d, --dry-run      Show what would be copied without making any changes"
    echo "  -h, --help         Show this help message"
}

# Parse arguments
while [[ $# -gt 0 ]]; do
    case "$1" in
        -p|--project)
            PROJECT_LOCAL=true
            TARGET_DIR="$(pwd)/.agents"
            shift
            ;;
        -t|--target)
            TARGET_DIR="$2"
            shift 2
            ;;
        -d|--dry-run)
            DRY_RUN=true
            shift
            ;;
        -h|--help)
            show_help
            exit 0
            ;;
        *)
            echo "Unknown option: $1"
            show_help
            exit 1
            ;;
    esac
done

echo "=== Installing Smart Transactions Skill ==="
echo "Target directory: $TARGET_DIR"
if [ "$DRY_RUN" = true ]; then
    echo "Running in DRY-RUN mode. No files will be written."
fi
echo "------------------------------------------"

# Source directories
SRCS=("skill" "agents" "commands" "rules")

# Check that we are in the repository root
for src in "${SRCS[@]}"; do
    if [ ! -d "$src" ]; then
        echo "Error: Directory '$src' not found. Please run this script from the root of the repository."
        exit 1
    fi
done

# Perform copy
for src in "${SRCS[@]}"; do
    dest_dir="$TARGET_DIR/$src"
    
    if [ "$DRY_RUN" = true ]; then
        echo "[Dry-Run] Would create directory: $dest_dir"
        find "$src" -type f | while read -r file; do
            echo "[Dry-Run] Would copy $file to $TARGET_DIR/$file"
        done
    else
        # Create destination directory
        mkdir -p "$dest_dir"
        # Copy files
        cp -R "$src/"* "$dest_dir/"
        echo "✓ Copied $src/ to $dest_dir/"
    fi
done

echo "------------------------------------------"
if [ "$DRY_RUN" = true ]; then
    echo "Dry run complete. No changes were made."
else
    echo "Installation complete!"
    if [ "$PROJECT_LOCAL" = true ]; then
        echo "The skill is now active for this local project workspace."
    else
        echo "The skill is now installed globally for Claude Code/agents."
    fi
    echo "To test it, try asking your agent: 'how do I build a Jito bundle in Rust?'"
fi
