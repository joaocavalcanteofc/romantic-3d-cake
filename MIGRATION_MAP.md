# Migration Map

No pre-existing files or directories were relocated during the repository organization. The repository contains a single application, and keeping it at the repository root avoids unnecessary changes to imports, asset paths, and development commands.

| Original path | New path | Reason | Risk or note |
| --- | --- | --- | --- |
| `.` | `.` | Preserve the existing single-project layout. | Root-relative asset URLs remain unchanged; hosting from a subpath may require future deployment configuration. |

Generated output, installed dependencies, editor settings, source files, and local assets were preserved in their original locations.
