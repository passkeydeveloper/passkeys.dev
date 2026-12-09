# passkeys.dev

## Development

Dependencies and tasks are managed with [mise](https://mise.jdx.dev/). Install mise, then from the project folder run:

```sh
mise trust
mise install   # Go, Node, Hugo Extended, Dart Sass, markdownlint-cli2; then installs npm deps and enables the pre-commit hook
mise run start # starts the dev server
```

The site will be available locally at http://localhost:1313.

### Tasks

Run `mise tasks` to list them all.

| Task                     | Description                                             |
| ------------------------ | ------------------------------------------------------- |
| `mise run setup`         | Install npm dependencies and enable the pre-commit hook |
| `mise run start`         | Run the Hugo dev server                                 |
| `mise run build`         | Production build (`hugo --gc --minify`)                 |
| `mise run lint`          | Lint Markdown with markdownlint-cli2                    |
| `mise run validate:data` | Validate data files against their JSON schemas          |
| `mise run check`         | Run all pre-commit checks (`lint` and `validate:data`)  |
| `mise run mod:update`    | Update Hugo modules                                     |

The pre-commit hook (`.git-hooks/pre-commit`) runs the same lint and data validation checks.

## Data-driven pages

The [credential manager algorithm support](content/en/docs/reference/credential-managers/alg-support.md) table is generated from `data/cm-algos.json`. Edit the JSON, not the page. The file declares its schema (`schemas/cm-algos.schema.json`), so editors like VS Code autocomplete and validate it as you type.

## Managing Hugo

Hugo Extended is installed by mise at the version in `.hvm` (read via a template in `mise.toml`), so `.hvm` stays the single source of truth for both mise and [Hugo Version Manager](https://github.com/jmooring/hvm). To change the Hugo version, edit `.hvm` only.
