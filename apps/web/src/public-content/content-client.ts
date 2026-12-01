import type { ContentGroup, ContentGroupData } from "@stash/contracts/cms";
import type { ContentSource } from "./content-source.ts";

/**
 * Module content-client (`gam-ai-knowledge/concepts/public-content.md` §16 content-client;
 * PUB-F-6): reads a content group from its source (the content files, #184) at most once per
 * `CONTENT_REFRESH_SECONDS` and holds the result in between, so a change saved in a file
 * shows on the public page within that time (PUB-AC-1.4).
 *
 * Slice 3a (#182) delivers rules 1, 2 (without images), 4, and 5. A failed read leaves nothing
 * held; keeping the last loaded version through an outage (rule 3, PUB-F-8, PUB-AC-1.6) and the
 * image files follow with slice 3 (#173).
 */

export interface LoadResult {
  data?: ContentGroupData;
  /** The time of the attempt that loaded `data`, in milliseconds since the epoch. */
  loadedAt?: number;
}

export interface ContentClient {
  get(group: ContentGroup): Promise<LoadResult>;
}

export interface ContentClientOptions {
  source: ContentSource;
  refreshSeconds: number;
  /** The clock seam (§16, design for testability); milliseconds since the epoch. */
  clock?: () => number;
}

interface GroupState {
  held: LoadResult;
  lastAttemptAt: number;
  attempt: Promise<void> | null;
}

export function createContentClient({
  source,
  refreshSeconds,
  clock = Date.now,
}: ContentClientOptions): ContentClient {
  const groups = new Map<ContentGroup, GroupState>();

  function attempt(group: ContentGroup, state: GroupState): Promise<void> {
    const startedAt = clock();
    state.lastAttemptAt = startedAt;
    return source(group)
      .then(
        (data) => {
          state.held = { data, loadedAt: startedAt };
        },
        () => {
          state.held = {};
        },
      )
      .finally(() => {
        state.attempt = null;
      });
  }

  return {
    async get(group) {
      let state = groups.get(group);
      if (state === undefined) {
        state = { held: {}, lastAttemptAt: 0, attempt: null };
        groups.set(group, state);
        state.attempt = attempt(group, state);
      } else if (
        state.attempt === null &&
        clock() - state.lastAttemptAt >= refreshSeconds * 1000
      ) {
        state.attempt = attempt(group, state);
      }
      if (state.attempt !== null) await state.attempt;
      return state.held;
    },
  };
}
