/**
 * Screens that hold work in progress register here, so a new site version, an
 * idle logout, or a sign-out can save it first instead of erasing it.
 */
export type UnsavedWork = {
  /** True while a page reload would interrupt or lose something. */
  isActive: () => boolean;
  /** Save what can be saved. Returns true when nothing is waiting any more. */
  flush: () => Promise<boolean>;
  /** True when what is still waiting is kept in this browser after a reload. */
  survivesReload: () => boolean;
  /** Stop timers and drop the work, after the user chose to leave. */
  discard?: () => void;
  /** Where to return after a reload, when the work can be reopened by URL. */
  resumeUrl?: () => string | null;
};

const works = new Set<UnsavedWork>();

export function registerUnsavedWork(work: UnsavedWork) {
  works.add(work);
  return () => {
    works.delete(work);
  };
}

export function hasActiveWork() {
  return [...works].some((work) => work.isActive());
}

export async function flushUnsavedWork(timeoutMs = 4000) {
  const results = Promise.all(
    [...works].map((work) => work.flush().catch(() => false))
  ).then((items) => items.every(Boolean));
  const timeout = new Promise<boolean>((resolve) => {
    setTimeout(() => resolve(false), timeoutMs);
  });
  return Promise.race([results, timeout]);
}

export function workSurvivesReload() {
  return [...works].every((work) => work.survivesReload());
}

export function discardUnsavedWork() {
  works.forEach((work) => work.discard?.());
}

export function activeWorkResumeUrl() {
  for (const work of works) {
    const url = work.resumeUrl?.();
    if (url) return url;
  }
  return null;
}
