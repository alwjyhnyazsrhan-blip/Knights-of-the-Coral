const { contextBridge } = require('electron');

// Marks the runtime as the official installed desktop app so RootGate opens the game directly.
contextBridge.exposeInMainWorld('__KOD_NATIVE_APP__', true);
contextBridge.exposeInMainWorld('__KOD_DESKTOP_PLATFORM__', process.platform);
