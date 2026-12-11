export interface HistoryEdit {
  rowId: string;
  columnId: string;
  oldValue: unknown;
  newValue: unknown;
}

export interface EditHistoryEntry {
  id: number;
  /** Position on the grid's shared undo timeline (layout changes use the same counter). */
  seq: number;
  edits: HistoryEdit[];
}

const cellKey = (e: { rowId: string; columnId: string }) => `${e.rowId}\u0000${e.columnId}`;

/** Undo/redo stacks of edits. Entries are removed by id, so late saves can't disturb the order. */
export function createEditHistory(limit: number, nextSeq: () => number) {
  let past: EditHistoryEntry[] = [];
  let future: EditHistoryEntry[] = [];
  let ids = 0;
  /** Bumped whenever the redo stack is cleared by a new step: a redo that fails after that has nothing to go back to. */
  let redoEpoch = 0;
  const trim = (edits: HistoryEdit[], keep: Set<string>) => edits.filter((e) => keep.has(cellKey(e)));
  return {
    push(edits: HistoryEdit[]): EditHistoryEntry {
      const entry = { id: ++ids, seq: nextSeq(), edits };
      past = [...past, entry].slice(-limit);
      future = [];
      redoEpoch++;
      return entry;
    },
    /** Takes the latest step off the undo stack, onto the redo stack. */
    undo(): EditHistoryEntry | undefined {
      const entry = past.at(-1);
      if (!entry) return undefined;
      past = past.slice(0, -1);
      const moved = { ...entry, seq: nextSeq() };
      future = [moved, ...future];
      return moved;
    },
    redo(): EditHistoryEntry | undefined {
      const entry = future[0];
      if (!entry) return undefined;
      future = future.slice(1);
      const moved = { ...entry, seq: nextSeq() };
      past = [...past, moved].slice(-limit);
      return moved;
    },
    /** Puts a step whose replay failed back where it came from (`from` is the stack it left). */
    restore(entry: EditHistoryEntry, from: 'undo' | 'redo') {
      future = future.filter((e) => e.id !== entry.id);
      past = past.filter((e) => e.id !== entry.id);
      // Back in timeline order: newer steps pushed meanwhile stay on top.
      if (from === 'undo') past = [...past, entry].sort((x, y) => x.seq - y.seq).slice(-limit);
      else future = [entry, ...future].sort((x, y) => y.seq - x.seq);
    },
    /**
     * A replay saved some cells and failed others: the step stays where it moved with the cells that saved, and the
     * failed cells go back as their own step, so the next press retries only them.
     */
    restoreFailed(
      entry: EditHistoryEntry,
      cells: Iterable<{ rowId: string; columnId: string }>,
      from: 'undo' | 'redo',
      epoch = redoEpoch,
    ) {
      const failed = new Set([...cells].map(cellKey));
      const back = { ...entry, id: ++ids, edits: entry.edits.filter((e) => failed.has(cellKey(e))) };
      const update = (list: EditHistoryEntry[]) =>
        list.flatMap((e) => {
          if (e.id !== entry.id) return [e];
          const edits = e.edits.filter((x) => !failed.has(cellKey(x)));
          return edits.length ? [{ ...e, edits }] : [];
        });
      past = update(past);
      future = update(future);
      // A newer step cleared redo since this redo started: the failed cells don't come back.
      if (back.edits.length && !(from === 'redo' && epoch !== redoEpoch)) this.restore(back, from);
    },
    removeById(id: number) {
      past = past.filter((e) => e.id !== id);
      future = future.filter((e) => e.id !== id);
    },
    /** Keeps only the listed cells of a step; drops the step when none are left. */
    keepOnly(id: number, cells: Iterable<{ rowId: string; columnId: string }>) {
      const keep = new Set([...cells].map(cellKey));
      const update = (list: EditHistoryEntry[]) =>
        list.flatMap((e) => {
          if (e.id !== id) return [e];
          const edits = trim(e.edits, keep);
          return edits.length ? [{ ...e, edits }] : [];
        });
      past = update(past);
      future = update(future);
    },
    clearRedo() {
      future = [];
      redoEpoch++;
    },
    epoch: (): number => redoEpoch,
    peekUndoSeq: (): number | undefined => past.at(-1)?.seq,
    peekRedoSeq: (): number | undefined => future[0]?.seq,
  };
}

export type EditHistory = ReturnType<typeof createEditHistory>;
