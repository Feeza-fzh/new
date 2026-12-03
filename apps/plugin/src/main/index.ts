// index.ts – Figma plugin entry point (main thread).
// A-01, PRD 7.1: main thread never touches the network.
// A-02: main thread owns the Figma API and clientStorage.

import { registerMessageHandler } from './messages.js';

// UI-1: width 400 stays within 320–560px. themeColors passes Figma theme variables.
figma.showUI(__html__, { width: 400, height: 560, themeColors: true });
registerMessageHandler();
