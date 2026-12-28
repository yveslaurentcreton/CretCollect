// The commands that start CretCollect, as the section "Start it" of docs/installation.md gives them, for the release
// this site documents. scripts/start-commands.test.mjs fails when the two differ.

import { repository, version } from "../site.mjs";

export const startCommands = [
  "mkdir cretcollect && cd cretcollect",
  `curl -fsSLO ${repository.replace("github.com", "raw.githubusercontent.com")}/v${version}/compose.yaml`,
  "docker compose up --detach --wait",
];
