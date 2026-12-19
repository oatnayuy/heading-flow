# Heading Flow

Heading Flow is an Obsidian plugin for managing Markdown headings. It previews numbering changes across notes, adjusts heading levels in the active note, and displays heading counts in the status bar and file explorer.

## Install from source

Build the plugin locally with Node.js 24 and npm. Run both commands from the repository root.

```bash
npm ci
npm run build
```

1. Create `<vault>/.obsidian/plugins/heading-flow/` in your vault.
2. Copy the generated `main.js`, [manifest.json](manifest.json), and [styles.css](styles.css) into that directory.
3. Reload Obsidian and enable **Heading Flow** under **Settings → Community plugins**.

## Preview heading numbers

Open a Markdown note and run `Add/Renumber heading numbering` from the command palette. Leave **Apply to** set to **Current file**. The default **Technical Outline** preset numbers each heading according to its position in the hierarchy.

| Original | Preview |
| --- | --- |
| `# Design` | `# 1 Design` |
| `## Inputs` | `## 1.1 Inputs` |
| `## Outputs` | `## 1.2 Outputs` |
| `# Tests` | `# 2 Tests` |

Select **Apply Renumbering** to update the note or **Close** to leave it unchanged. The parser recognizes ATX and Setext headings and skips frontmatter and fenced code blocks.

## Commands

| Command | Function | Scope |
| --- | --- | --- |
| `Add/Renumber heading numbering` | Apply a [numbering preset](src/numbering-presets.ts) or custom templates for H1–H6. | Current file or folder |
| `Remove heading numbering` | Remove prefixes that match a numbering style or custom regular expressions. | Current file or folder |
| `Shift heading levels` | Promote or demote a range of heading levels, with optional renumbering. | Current file |

For a batch update, select **Current folder** under **Apply to**. Heading Flow processes Markdown notes in the active note's folder. Enable **Include subfolders** to process nested notes as well.

Numbering restarts in each file. Heading Flow skips files modified after the preview. Generate a new preview to include those changes.

## Settings

| Setting | Function |
| --- | --- |
| `Default Numbering Style` | Select a preset or configure a separate template for each level from H1 to H6. |
| `Cleanup before renumber` | Remove prefixes that match the default numbering style before applying new numbers. For regular expressions, run `Remove heading numbering` in **Regex rules** mode. |
| `File explorer heading stats` | Hide counts, display them below file names, or align them to the right. |
| `Status Bar Heading Levels` | Select the heading levels to display in the status bar. H1–H3 are visible by default. |

## Development

After installing dependencies with `npm ci`, run the following commands from the repository root.

```bash
npm test         # Run the Vitest suite
npm run check    # Check TypeScript types without emitting files
npm run dev      # Rebuild when source files change
```

The production build checks TypeScript types and bundles the plugin with esbuild. Git ignores the generated `main.js`. Keep source files, tests, the manifest, styles, and dependency files under version control.
