// an extra preload for the timing run: reports the page's long tasks and paints to the main process
/* global PerformanceObserver */
const { ipcRenderer } = require('electron');
try {
  new PerformanceObserver((l) => { for (const e of l.getEntries()) ipcRenderer.send('perf:longtask', Math.round(e.startTime), Math.round(e.duration)); }).observe({ entryTypes: ['longtask'] });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) ipcRenderer.send('perf:paint', e.name, Math.round(e.startTime)); }).observe({ type: 'paint', buffered: true });
} catch (e) { ipcRenderer.send('perf:paint', 'observer failed ' + e.message, 0); }
