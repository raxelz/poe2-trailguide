'use strict';
// "Report a problem": the address of a new GitHub issue with the app's version and the system already filled in. Nothing else is
// added: the game log holds other players' names and chat, so it is for the person to decide what goes in.
const SYSTEMS = { win32: 'Windows', linux: 'Linux', darwin: 'macOS (Darwin)' };

function reportUrl({ repo, version, platform, release, arch }) {
  const body = [
    '**What happened:**', '', '', '**What you expected:**', '', '', '**How to make it happen again:**', '', '',
    '---', `App version: ${version}`, `System: ${SYSTEMS[platform] || platform} ${release} (${arch})`,
    '', '_This issue is public. If you attach a log, remove names and chat first._',
  ].join('\n');
  return `https://github.com/${repo}/issues/new?${new URLSearchParams({ labels: 'bug', body })}`;
}

module.exports = { reportUrl };
