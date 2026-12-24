import { ChangeDetectionStrategy, Component, computed, ElementRef, input, signal, viewChild } from "@angular/core";
import type { GraphCanvasComponent } from "../graph-canvas/graph-canvas.component";
import { buildStepKey, type StepLocation } from "./step-search.utils";

/** Results listed at once. Typing more is quicker than scrolling a longer list. */
const MAX_LISTED_RESULTS = 30;

/** Separates the levels of a result's location. */
const TRAIL_SEPARATOR = " › ";

/** Numbers each instance, so two viewers on one page keep separate list ids. */
let nextInstanceId = 0;

/** One row of the results list. */
interface ResultRow {
  key: string;
  step: StepLocation;
  where: string;
}

/**
 * Buttons that take you to a failed step, and a box that finds any step.
 *
 * PURPOSE: In a long run the step you need is often off screen or inside a closed
 * subgraph.
 *
 * VALUE: Built into the canvas, or placed anywhere by a host with
 * `findPlacement="host"`. The current failure is kept on the canvas, so a host's
 * own buttons and these agree.
 */
@Component({
  selector: "mr-graph-find",
  templateUrl: "./graph-find.component.html",
  styleUrl: "./graph-find.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GraphFindComponent {
  /** The canvas to search and move. */
  readonly canvas = input.required<GraphCanvasComponent>();

  /** Whether to show the failure buttons once a step has failed. Default true. */
  readonly showFailures = input(true);

  /** Whether to show the step search. Default true. */
  readonly showSearch = input(true);

  private readonly searchBox = viewChild<ElementRef<HTMLInputElement>>("searchBox");
  private readonly resultList = viewChild<ElementRef<HTMLElement>>("resultList");
  protected readonly listId = `mr-graph-find-${nextInstanceId++}`;
  protected readonly query = signal("");
  /** The list hides after a pick, while the text stays for the next one. */
  protected readonly listOpen = signal(false);
  private readonly activeIndex = signal(0);

  protected readonly failureCount = computed(() => this.canvas().failures().length);
  protected readonly failureLabel = computed(() => {
    const count = this.failureCount();
    const current = this.canvas().failureIndex();
    if (current >= 0) return `Failure ${current + 1} of ${count}`;
    return count === 1 ? "Show failure" : `Show ${count} failures`;
  });

  private readonly matches = computed(() => (this.listOpen() ? this.canvas().searchSteps(this.query()) : []));
  protected readonly rows = computed<ResultRow[]>(() =>
    this.matches().slice(0, MAX_LISTED_RESULTS).map((step) => ({
      key: buildStepKey(step.path, step.node.id),
      step,
      where: [...step.trail, ...(step.groupLabel ? [step.groupLabel] : [])].join(TRAIL_SEPARATOR),
    })),
  );
  protected readonly hiddenCount = computed(() => this.matches().length - this.rows().length);
  protected readonly showList = computed(() => this.listOpen() && this.query().trim().length > 0);
  /** Stays inside the list when a status update shortens it. */
  protected readonly activeRow = computed(() => Math.min(this.activeIndex(), this.rows().length - 1));

  /** Puts the cursor in the search box, for a host's own shortcut or button. */
  focusSearch(): void {
    const box = this.searchBox()?.nativeElement;
    box?.focus();
    box?.select();
  }

  protected onQuery(text: string): void {
    this.query.set(text);
    this.activeIndex.set(0);
    this.listOpen.set(true);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.isComposing) return;
    const count = this.rows().length;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const change = event.key === "ArrowDown" ? 1 : -1;
      if (!this.showList()) this.listOpen.set(true);
      else if (count) this.moveActive((this.activeRow() + change + count) % count);
    } else if (event.key === "Enter") {
      const row = this.rows()[this.activeRow()];
      if (row) this.choose(row);
      else this.listOpen.set(true);
    } else if (event.key === "Escape" && this.query()) {
      if (this.showList()) this.listOpen.set(false);
      else this.query.set("");
    } else return;
    // Handled here, so a host dialog or menu does not act on the same key.
    event.preventDefault();
    event.stopPropagation();
  }

  protected choose(row: ResultRow): void {
    this.canvas().revealStep(row.step.node.id, row.step.path);
    this.listOpen.set(false);
  }

  private moveActive(index: number): void {
    this.activeIndex.set(index);
    this.resultList()?.nativeElement.children[index]?.scrollIntoView({ block: "nearest" });
  }
}
