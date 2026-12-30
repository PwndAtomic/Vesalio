(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const allowed = key => /^(?:osteo\.|vesalio[.:])[a-zA-Z0-9._:-]{1,150}$/.test(key) && key !== 'osteo.profile.name' && key !== 'osteo.update.autotry';
  const status = text => { $('status').textContent = text; };
  const maxBytes = 5 * 1024 * 1024;
  $('export').addEventListener('click', () => {
    try {
      const entries = Object.keys(localStorage).filter(allowed).sort().map(key => [key,localStorage.getItem(key)]).filter(([,v]) => typeof v === 'string');
      const blob = new Blob([JSON.stringify({format:'vesalio-local-backup',version:1,entries})],{type:'application/json'});
      if (blob.size > maxBytes) throw Error('Backup exceeds 5 MiB');
      const url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href=url; a.download='vesalio-local-backup.json'; document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),1000);
      status('Exported '+entries.length+' settings/data entries. Keep the backup private.');
    } catch (e) { status('Export failed: '+e.message); }
  });
  $('import').addEventListener('click', async () => {
    const file = $('file').files[0];
    if (!file) return status('Choose your backup file first.');
    const replace = $('replace').checked;
    $('import').disabled = true;
    const undo = [];
    try {
      if (file.size > maxBytes) throw Error('Backup exceeds 5 MiB');
      const data = JSON.parse(await file.text());
      if (!data || data.format !== 'vesalio-local-backup' || data.version !== 1 || !Array.isArray(data.entries) || data.entries.length > 1000) throw Error('Not a Vesalio local backup');
      const seen = new Set();
      for (const pair of data.entries) {
        if (!Array.isArray(pair) || pair.length !== 2 || typeof pair[0] !== 'string' || !allowed(pair[0]) || typeof pair[1] !== 'string' || seen.has(pair[0])) throw Error('Invalid backup entry');
        seen.add(pair[0]);
      }
      let copied=0,skipped=0;
      for (const [k,v] of data.entries) {
        const previous=localStorage.getItem(k);
        if (previous!==null && !replace) { skipped++; continue; }
        undo.push([k,previous]); localStorage.setItem(k,v); copied++;
      }
      status('Imported '+copied+' entries; kept '+skipped+' existing entries. Open Vesalio again; offline models will need downloading.');
    } catch (e) {
      let rollbackFailed=false;
      for (const [k,v] of undo.reverse()) { try { if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v); } catch { rollbackFailed=true; } }
      status('Import failed: '+e.message+(rollbackFailed?' — rollback incomplete; retain your backup.':' — existing data unchanged.'));
    } finally { $('import').disabled = false; }
  });
})();
