# Security Policy

## Sensitive and Local Content

Do not commit credentials, environment files, private keys, personal photographs, copyrighted audio, or other private media. Local environment files and user-provided media paths are excluded by the repository ignore rules.

Only commit environment templates containing placeholder values. Never place a real token, password, connection string, session, or private endpoint in an example file.

## User-Provided Assets

This project expects some media to be supplied locally by each user. Follow the README files inside the relevant `public` subdirectories and confirm that you have permission to use every asset.

Large 3D models are intentionally excluded until a Git LFS strategy is explicitly selected. Do not force-add ignored models or media.

## Reporting a Vulnerability

Do not disclose credentials, personal data, or exploit details in a public issue. Once the repository is hosted, use GitHub private vulnerability reporting if it is enabled. Otherwise, contact the maintainer through a private channel listed on their GitHub profile.
