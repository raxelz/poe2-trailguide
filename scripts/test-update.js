// `npm run test:update`: saves what the code does now as the new snapshots (after a change you meant to make), then look at the diff in git.
const { spawnSync } = require('child_process');
const env = { ...process.env, UPDATE_SNAPSHOTS: '1' };
const run = (cmd, args) => { const r = spawnSync(cmd, args, { stdio: 'inherit', env, shell: true }); if (r.status) process.exit(r.status); };
run('npm', ['run', 'test:unit']);
run('npm', ['run', 'test:ui', '--', '--update']);
