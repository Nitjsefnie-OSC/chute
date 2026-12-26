/** What Watch Tonight remembers while its screens are gone or covered; it lives with the flow. */
export class WatchTonightMemory {
  private chosen: readonly string[] = [];
  private index = 0;
  private started = 0;

  /** The genres "Something new" keeps to; none means all. */
  get genres(): readonly string[] {
    return this.chosen;
  }

  /** Which suggestion shows: one past the last once the viewer has asked for more than there are. */
  get shown(): number {
    return this.index;
  }

  /** The number of the current run of suggestions: each one is read afresh. */
  get run(): number {
    return this.started;
  }

  chooseGenres(genres: readonly string[]): void {
    this.chosen = genres;
  }

  show(index: number): void {
    this.index = index;
  }

  startOver(): void {
    this.index = 0;
    this.started += 1;
  }
}
