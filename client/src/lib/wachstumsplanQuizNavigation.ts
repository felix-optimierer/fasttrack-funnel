/** Immediate lock plus a short post-render cooldown: a double-click cannot skip a view. */
export function createQuizNavigationGate() {
  let locked = false;
  return {
    enter() {
      if (locked) return false;
      locked = true;
      return true;
    },
    release() {
      locked = false;
    },
    get locked() {
      return locked;
    },
  };
}
export const QUIZ_NAVIGATION_COOLDOWN_MS = 350;
