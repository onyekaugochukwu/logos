// Safe bridge between the web pages and the main process.
const { contextBridge, ipcRenderer, webUtils } = require('electron');

const INVOKE = new Set([
  'app:info', 'store:getAll', 'store:set',
  'bible:list', 'bible:load', 'bible:saveImported', 'bible:delete',
  'dialog:open', 'file:exists', 'file:readBytes', 'file:readText', 'file:stat',
  'shell:openPath', 'shell:showItem', 'branding:setLogo',
  'presentation:newDir', 'presentation:saveSlide', 'presentation:deleteDir', 'presentation:convert',
  'clipboard:read', 'output:getState', 'displays:get', 'displays:setOutput', 'output:setVisible',
  'bible:readImport', 'file:saveText', 'shell:openExternal', 'songs:readFiles', 'songs:readFolder', 'songs:readEasyWorship',
  'stage:setDisplay', 'stream:setDisplay', 'server:info', 'server:setEnabled', 'server:newPin', 'update:check', 'quick:show'
]);
const SEND = new Set(['output:state', 'output:command', 'output:mediaStatus', 'output:key', 'output:tickerDone', 'show:state', 'remote:searchResult', 'quick:submit', 'quick:close']);
const ON = new Set(['displays:changed', 'output:state', 'output:command', 'output:mediaStatus', 'operator:key', 'output:tickerDone',
  'remote:command', 'remote:search', 'quick:scripture', 'quick:reset', 'update:available']);

contextBridge.exposeInMainWorld('logos', {
  invoke(channel, ...args) {
    if (!INVOKE.has(channel)) throw new Error('Blocked channel ' + channel);
    return ipcRenderer.invoke(channel, ...args);
  },
  send(channel, payload) {
    if (!SEND.has(channel)) throw new Error('Blocked channel ' + channel);
    ipcRenderer.send(channel, payload);
  },
  on(channel, cb) {
    if (!ON.has(channel)) throw new Error('Blocked channel ' + channel);
    const listener = (event, payload) => cb(payload);
    ipcRenderer.on(channel, listener);
    return () => ipcRenderer.removeListener(channel, listener);
  },
  // Real path of a file dropped onto the window.
  pathForFile(file) {
    try {
      return webUtils.getPathForFile(file);
    } catch {
      return file.path || '';
    }
  }
});
