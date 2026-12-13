// Shared by esbuild, the loopback server and the offline page.
export const features = {
  teaching: { file: 'teaching.js', pages: ['prep', 'cw'] },
  board: { file: 'board.js', pages: ['honor'] },
};
export const themes = { bootstrap: 'Bootstrap 5', tailwind: 'Tailwind' };
export const workspacePath = '/api/workspace';
export const defaultPort = 4178;
export const backupMediaLimit = 60 * 1024 * 1024;
export const browserSaveDelay = 250;
export const workspaceFile = 'workspace.js';
