// Settings → Backup: save everything the app remembers to a file, and put a saved file back (main/backup.js reads and writes the file).
import { toast } from '../../lib/dom.js';
import { store } from '../../lib/store.js';
import { S } from '../../lib/state.js';

export function createBackup({ api }) {
  const Backup = {
    // about this PC and this moment: never put in a backup, and kept as they are by a restore
    LOCAL: ['version', 'mapRun', 'xp.area'],
    travels(entries) { return Object.fromEntries(Object.entries(entries).filter(([k]) => !this.LOCAL.includes(k))); },
    stays(entries) { return Object.fromEntries(Object.entries(entries).filter(([k]) => this.LOCAL.includes(k))); },
    async save() {
      const r = await api.backupSave(this.travels(store.dump()));
      if (r.ok) toast('Backup saved: ' + r.path, 6000);
      else if (r.error) toast('Could not save the backup: ' + r.error, 6000);
    },
    async restore() {
      const b = await api.backupOpen();
      if (!b.ok) { if (b.error) toast(b.error, 6000); return; }
      const when = b.made ? new Date(b.made).toLocaleDateString() : 'an unknown date';
      if (!confirm(`Restore the backup from ${when}?\n\nIt replaces everything saved in this app. This cannot be undone.`)) return;
      // from here the page writes nothing more: what it holds in memory is the old data
      if (!store.replace({ ...this.travels(b.storage), ...this.stays(store.dump()) })) { toast('There is not enough room to restore this backup. Nothing was changed.', 8000); return; }
      try { await api.setSettings({ ...b.settings, hotkeys: { ...S.hotkeys, ...b.settings.hotkeys } }); } finally { location.reload(); }
    },
  };
  return Backup;
}
