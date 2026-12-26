import { sameReportForm, type ReportForm } from "@/lib/report-form";

export type SaveStatus = "idle" | "waiting" | "saving" | "saved" | "failed" | "conflict";

export type SavePayload = {
  id: string;
  isNew: boolean;
  updatedAt: string | null;
  form: ReportForm;
};

export type SaveResult = { updatedAt: string | null };

/**
 * network: worth retrying. conflict: a newer version is stored.
 * missing: the report was deleted. rejected: the user has to act.
 */
export type SaveErrorKind = "network" | "conflict" | "missing" | "rejected";

export class SaveError extends Error {
  readonly kind: SaveErrorKind;
  readonly server?: { updatedAt: string | null; form: ReportForm };

  constructor(
    message: string,
    kind: SaveErrorKind,
    server?: { updatedAt: string | null; form: ReportForm }
  ) {
    super(message);
    this.kind = kind;
    this.server = server;
  }
}

export type ReportDocOptions = {
  id: string;
  isNew: boolean;
  updatedAt: string | null;
  /** False on the basic plan: the text stays in this browser only. */
  canSave: boolean;
  send: (payload: SavePayload) => Promise<SaveResult>;
  /** Keep the text in this browser, or pass null to remove it. */
  storeDraft: (doc: ReportDoc, form: ReportForm | null) => void;
  onStatus?: (doc: ReportDoc) => void;
  onSaved?: (doc: ReportDoc, form: ReportForm) => void;
  delayMs?: number;
  retryMs?: number[];
};

const activeSaves = new Set<Promise<unknown>>();

/** Wait for saves that a previous screen started, before reading the server. */
export async function settleSaves(timeoutMs = 5000) {
  if (!activeSaves.size) return;
  await Promise.race([
    Promise.allSettled([...activeSaves]),
    new Promise((resolve) => setTimeout(resolve, timeoutMs)),
  ]);
}

/**
 * One open report and its own save queue.
 *
 * The id, the version, and the waiting text belong to this object and not to
 * the screen. Switching to another report creates another ReportDoc, so a late
 * response can never attach one report's id to another report's text.
 * Only one save runs at a time, and the latest text always goes last.
 */
export class ReportDoc {
  readonly id: string;
  readonly canSave: boolean;
  isNew: boolean;
  updatedAt: string | null;
  status: SaveStatus = "idle";
  message = "";
  /** The report was deleted elsewhere, so there is no newer version to load. */
  missing = false;

  private pending: ReportForm | null = null;
  /** Texts that were sent and whose response never arrived. */
  private unconfirmed: ReportForm[] = [];
  private running: Promise<void> | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private retries = 0;
  /** A save was requested and did not start yet. */
  private wanted = false;
  private closed = false;

  constructor(private readonly options: ReportDocOptions) {
    this.id = options.id;
    this.isNew = options.isNew;
    this.updatedAt = options.updatedAt;
    this.canSave = options.canSave;
  }

  /** True while the latest text is not stored on the server, or not delivered. */
  get dirty() {
    return this.pending !== null || this.running !== null;
  }

  /** The user changed the report. */
  edit(form: ReportForm) {
    if (this.closed) return;
    this.pending = form;
    this.options.storeDraft(this, form);
    if (!this.canSave || this.status === "conflict") return;
    if (this.status !== "failed" && this.status !== "saving") this.setStatus("waiting");
    this.schedule(this.options.delayMs ?? 1200);
  }

  /** Save now. A new report is saved even if it has no pending edit. */
  save(form: ReportForm) {
    if (this.closed || !this.canSave) return Promise.resolve();
    if (this.isNew && !this.running && !this.pending) this.pending = form;
    return this.flush();
  }

  flush(): Promise<void> {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (this.closed || !this.canSave) return Promise.resolve();
    this.wanted = true;
    if (this.running) return this.running;
    if (!this.readyToSend()) return Promise.resolve();
    if (this.status === "conflict") {
      return Promise.reject(new SaveError(this.message, "conflict"));
    }
    const running: Promise<void> = this.drain().finally(() => activeSaves.delete(running));
    activeSaves.add(running);
    this.running = running;
    return running;
  }

  /** A basic-plan report was downloaded or shared, so nothing is waiting. */
  markDelivered() {
    if (this.canSave) return;
    this.pending = null;
    this.options.storeDraft(this, null);
  }

  /** Stop saving and forget the waiting text. */
  discard() {
    this.closed = true;
    this.pending = null;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.options.storeDraft(this, null);
  }

  private readyToSend() {
    return Boolean(this.pending?.kindergartenName?.trim());
  }

  private schedule(ms: number) {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      this.flush().catch(() => {
        /* the status already shows the problem */
      });
    }, ms);
  }

  private setStatus(status: SaveStatus, message = "") {
    this.status = status;
    this.message = message;
    this.options.onStatus?.(this);
  }

  private async drain() {
    // Yield once, so `running` is set before the first request starts.
    await Promise.resolve();
    try {
      // Typing during a save waits for its own timer, unless a flush asked for it.
      while (!this.closed && this.wanted && this.readyToSend()) {
        this.wanted = false;
        const form = this.pending as ReportForm;
        this.pending = null;
        this.setStatus("saving");
        try {
          const result = await this.options.send({
            id: this.id,
            isNew: this.isNew,
            updatedAt: this.updatedAt,
            form,
          });
          this.accept(form, result.updatedAt);
        } catch (error) {
          if (!this.recover(form, error)) throw error;
        }
      }
      this.running = null;
      if (!this.closed) this.setStatus(this.pending ? "waiting" : "saved");
    } finally {
      this.running = null;
    }
  }

  private accept(form: ReportForm, updatedAt: string | null) {
    this.isNew = false;
    this.updatedAt = updatedAt;
    this.unconfirmed = [];
    this.retries = 0;
    if (this.closed) return;
    this.options.onSaved?.(this, form);
    if (!this.pending) this.options.storeDraft(this, null);
  }

  /** Returns true when the loop may continue. */
  private recover(form: ReportForm, error: unknown) {
    const problem =
      error instanceof SaveError
        ? error
        : new SaveError((error as Error)?.message || "שמירת הדוח נכשלה", "network");
    const server = problem.server;

    // An earlier request reached the server, and only its response was lost.
    if (
      problem.kind === "conflict" &&
      server &&
      [...this.unconfirmed, form].some((sent) => sameReportForm(server.form, sent))
    ) {
      if (!this.pending && !sameReportForm(server.form, form)) this.pending = form;
      this.accept(server.form, server.updatedAt);
      this.wanted = true;
      return true;
    }

    if (!this.pending) this.pending = form;
    if (this.closed) return false;
    if (problem.kind === "conflict" || problem.kind === "missing") {
      this.missing = problem.kind === "missing";
      this.setStatus("conflict", problem.message);
      return false;
    }
    this.setStatus("failed", problem.message);
    if (problem.kind === "network") {
      this.unconfirmed = [...this.unconfirmed, form].slice(-10);
      const delays = this.options.retryMs ?? [3000, 10000, 30000];
      this.schedule(delays[Math.min(this.retries, delays.length - 1)]);
      this.retries += 1;
    }
    return false;
  }
}
