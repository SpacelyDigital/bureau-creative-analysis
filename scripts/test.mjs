import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
await mkdir('.qa',{recursive:true});
await build({entryPoints:['tests/benchmark.test.ts'],bundle:true,platform:'node',format:'esm',outfile:'.qa/benchmark.test.mjs',external:['node:*']});
const run=spawnSync(process.execPath,['--test','.qa/benchmark.test.mjs'],{stdio:'inherit'});
process.exit(run.status??1);
