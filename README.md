# Heading Flow

Preview and edit Markdown heading numbers and levels in Obsidian. Track the structure of a note with heading counts in the status bar and file explorer.

## Install from source

Heading Flow is in local development and has yet to be published in the Obsidian community plugin directory. To build it locally, run the following commands from the repository root with Node.js 24 and npm.

```bash
npm ci
npm run build
```

1. Create `<vault>/.obsidian/plugins/heading-flow/` in your vault.
2. Copy the generated `main.js`, [manifest.json](manifest.json), and [styles.css](styles.css) into that folder.
3. Reload Obsidian and enable **Heading Flow** under **Settings → Community plugins**.

## Try it on one note

Open a Markdown note and run `Add/Renumber heading numbering` from the command palette. Leave **Apply to** set to **Current file**. The default **Technical Outline** preset produces a numbered hierarchy.

| Original | Preview |
| --- | --- |
| `# Design` | `# 1 Design` |
| `## Inputs` | `## 1.1 Inputs` |
| `## Outputs` | `## 1.2 Outputs` |
| `# Tests` | `# 2 Tests` |

Choose **Apply Renumbering** to update the note, or **Close** to leave it unchanged. The parser recognizes both ATX and Setext headings and skips frontmatter and fenced code blocks.

## Commands

| Command | What it changes | Scope |
| --- | --- | --- |
| `Add/Renumber heading numbering` | Apply a [numbering preset](src/numbering-presets.ts) or custom H1–H6 templates. | File or folder |
| `Remove heading numbering` | Strip prefixes using a numbering style or custom regular expressions. | File or folder |
| `Shift heading levels` | Promote or demote a range of levels, then optionally renumber. | Current file |

Select **Current folder** to process Markdown notes alongside the active note. Enable **Include subfolders** to reach nested notes. Numbering starts fresh in each file. Heading Flow skips files that changed after the preview. Open a new preview to include those edits.

## Settings

| Setting | Purpose |
| --- | --- |
| `Default Numbering Style` | Choose the default preset or customize H1–H6 separately. |
| `Cleanup before renumber` | Strip matching prefixes before numbering. For regex cleanup, run `Remove heading numbering` separately. |
| `File explorer heading stats` | Hide counts, show them below names, or align them to the right. |
| `Status Bar Heading Levels` | Choose which levels to count. H1–H3 are visible by default. |

## Development

After `npm ci`, run these commands from the repository root.

```bash
npm test         # Run the Vitest suite
npm run check    # Type-check without emitting files
npm run dev      # Rebuild on source changes
```

The production build runs the type checker and bundles the plugin with esbuild. Git ignores the generated `main.js`. Keep changes to the source, tests, manifest, styles, and dependency files under version control.
