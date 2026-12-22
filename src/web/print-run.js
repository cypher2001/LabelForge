/**
 * Print runs - how far a batch got, so one that stops can be finished
 *
 * A run holds references to the template records rather than their positions
 * in the table. Correcting a value is then picked up when the run continues,
 * and deleting a row cannot shift the run onto the wrong label.
 *
 * run.records     every record in the run, in printing order
 * run.done        records finished, all copies included
 * run.copiesDone  copies already printed of the record after those
 * run.reached     furthest point ever sent, which going back does not lower:
 *                 serial numbers up to here must not be issued again
 */

/** Start a run over these records */
export function createRun(records) {
  return { records: [...records], done: 0, copiesDone: 0, reached: 0 };
}

/** Whether there is anything to come back to */
export function isResumable(run) {
  return !!run && run.done < run.records.length && (run.done > 0 || run.copiesDone > 0);
}

/** Note one more copy of the next `size` records */
export function recordCopy(run, size) {
  run.copiesDone++;
  run.reached = Math.max(run.reached, Math.min(run.done + size, run.records.length));
}

/** Note that the next `size` records are finished */
export function finishRecords(run, size) {
  run.done = Math.min(run.done + size, run.records.length);
  run.copiesDone = 0;
  run.reached = Math.max(run.reached, run.done);
}

/** Continue from another position, keeping the copies done if it is unchanged */
export function moveTo(run, position) {
  const target = Math.min(Math.max(0, position), run.records.length);
  if (target === run.done) return;
  run.done = target;
  run.copiesDone = 0;
}

/**
 * Drop records that are no longer in the table
 * @returns {Object|null} The run, or null if there is nothing left to resume
 */
export function syncRun(run, tableRecords) {
  if (!run) return null;

  const present = new Set(tableRecords);
  if (!run.records.every(record => present.has(record))) {
    const kept = count => run.records.slice(0, count).filter(record => present.has(record)).length;
    const nextIsGone = !present.has(run.records[run.done]);
    const done = kept(run.done);
    const reached = kept(run.reached);
    run.records = run.records.filter(record => present.has(record));
    run.done = done;
    run.reached = reached;
    if (nextIsGone) run.copiesDone = 0;
  }
  return isResumable(run) ? run : null;
}

/**
 * What printing these records would mean for an unfinished run
 * @returns {'overlap'|'reprint'|'separate'} overlap: would repeat printed
 *   labels and also print waiting ones; reprint: only labels already printed
 */
export function compareToRun(run, records) {
  // A record with only some of its copies printed is both
  const printed = new Set(run.records.slice(0, run.done + (run.copiesDone > 0 ? 1 : 0)));
  const waiting = new Set(run.records.slice(run.done));
  const repeats = records.some(record => printed.has(record));
  const advances = records.some(record => waiting.has(record));
  if (repeats && advances) return 'overlap';
  return repeats && records.every(record => printed.has(record)) ? 'reprint' : 'separate';
}

/** A form that can be stored alongside the table */
export function serializeRun(run, tableRecords) {
  if (!run) return null;
  const position = new Map(tableRecords.map((record, i) => [record, i]));
  return {
    records: run.records.map(record => position.get(record)),
    done: run.done,
    copiesDone: run.copiesDone,
    reached: run.reached,
  };
}

/** Rebuild a stored run; null if it does not fit the table */
export function restoreRun(stored, tableRecords) {
  if (!stored || !Array.isArray(stored.records)) return null;
  const records = stored.records.map(i => tableRecords[i]);
  const counts = [stored.done, stored.copiesDone, stored.reached];
  if (records.some(record => !record) || !counts.every(n => Number.isInteger(n) && n >= 0)) return null;

  const run = { records, done: stored.done, copiesDone: stored.copiesDone, reached: Math.min(stored.reached, records.length) };
  return isResumable(run) ? run : null;
}
