# Heading Flow

Heading Flow is an Obsidian plugin for working with Markdown headings. It helps preview and apply heading numbering changes, remove existing numbering, shift heading levels, and show heading counts while you write.

The plugin is still in local development and is not published as an Obsidian community plugin yet.

## Features

- Add or renumber headings with configurable numbering presets.
- Remove existing heading numbering with either numbering-style rules or advanced regex rules.
- Shift heading levels in the current file, with optional renumbering afterward.
- Preview all heading transformations before applying them.
- Run heading numbering changes on the current file or the current folder.
- Show heading counts in the status bar.
- Show heading counts in the file explorer, either below file names or right aligned.

## Commands

Heading Flow adds these commands to the Obsidian command palette:

- `Remove heading numbering`
- `Add/Renumber heading numbering`
- `Shift heading levels`

## Settings

The settings tab includes:

- `Default numbering style`: the global numbering preset and per-level H1-H6 numbering rules.
- `Cleanup before renumber`: whether renumbering should first remove numbering that matches the default numbering style.
- `File explorer heading stats`: controls whether file explorer heading counts are hidden, shown below file names, or right aligned.
- `Status Bar Heading Levels`: toggles which H1-H6 counts appear in heading count displays.

## Development

Install dependencies:

```bash
npm install
```

Run tests:

```bash
npm test
```

Build the plugin:

```bash
npm run build
```

The build command generates `main.js`. The plugin also needs `manifest.json` and `styles.css`.

## Manual Installation

Build the plugin, then copy these files into an Obsidian vault plugin folder:

```text
main.js
manifest.json
styles.css
```

Example target folder:

```text
<vault>/.obsidian/plugins/heading-flow
```

Then reload Obsidian or disable and re-enable the plugin.

## Repository Notes

`main.js` is treated as a build artifact and is ignored by Git. Commit the source files, tests, `manifest.json`, `styles.css`, `package.json`, and `package-lock.json`.
