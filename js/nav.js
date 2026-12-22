// Navigation helpers for screens. app.js registers the real router here at startup.

let router = async () => {};
export const setRouter = (fn) => { router = fn; };

/** Go to a screen, e.g. go('trainee/<id>'). Re-draws if we're already there. */
export function go(path) {
  if (location.hash === '#/' + path) return router({});
  location.hash = '#/' + path;
  return undefined;
}

/** Re-draw the current screen after a change, keeping the scroll position. */
export const rerender = () => router({ keepScroll: true });
