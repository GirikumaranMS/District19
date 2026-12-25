/**
 * Pure placement selection reducer for Custom Studio "04 PRINTS".
 * Allows unchecking any placement down to 0 (no forced minimum-1 lock),
 * never auto-reselects when empty, and supports confirm-with-undo when
 * removing a placement that already has uploaded artwork or edited geometry.
 */
import {
  PLACEMENT_KEYS,
  isSleevePlacement,
  type GarmentKind,
  type PlacementKey,
} from "./config";

export interface PlacementSelectionState {
  activePlacements: PlacementKey[];
  selectedPrintKey: PlacementKey;
  pendingRemoveKey: PlacementKey | null;
}

export type PlacementAction =
  | {
      type: "TOGGLE";
      key: PlacementKey;
      hasEditedOrArtwork?: boolean;
    }
  | { type: "CONFIRM_REMOVE"; key: PlacementKey }
  | { type: "UNDO_REMOVE" }
  | { type: "SELECT_BOTH_SLEEVES" }
  | { type: "SELECT"; key: PlacementKey }
  | { type: "SET_ALL"; placements: PlacementKey[] }
  | { type: "SWITCH_GARMENT"; kind: GarmentKind; sleevesEnabled: boolean };

export function sortPlacements(keys: readonly PlacementKey[]): PlacementKey[] {
  return [...keys].sort((a, b) => PLACEMENT_KEYS.indexOf(a) - PLACEMENT_KEYS.indexOf(b));
}

export function placementReducer(
  state: PlacementSelectionState,
  action: PlacementAction
): PlacementSelectionState {
  switch (action.type) {
    case "TOGGLE": {
      const { key, hasEditedOrArtwork } = action;
      const isActive = state.activePlacements.includes(key);
      if (isActive) {
        if (hasEditedOrArtwork) {
          return {
            ...state,
            pendingRemoveKey: key,
          };
        }
        const next = sortPlacements(state.activePlacements.filter((k) => k !== key));
        return {
          activePlacements: next,
          selectedPrintKey:
            state.selectedPrintKey === key ? (next[0] ?? key) : state.selectedPrintKey,
          pendingRemoveKey: state.pendingRemoveKey === key ? null : state.pendingRemoveKey,
        };
      }
      const next = sortPlacements([...state.activePlacements, key]);
      return {
        activePlacements: next,
        selectedPrintKey: key,
        pendingRemoveKey: null,
      };
    }

    case "CONFIRM_REMOVE": {
      const next = sortPlacements(state.activePlacements.filter((k) => k !== action.key));
      return {
        activePlacements: next,
        selectedPrintKey:
          state.selectedPrintKey === action.key ? (next[0] ?? action.key) : state.selectedPrintKey,
        pendingRemoveKey: null,
      };
    }

    case "UNDO_REMOVE":
      return {
        ...state,
        pendingRemoveKey: null,
      };

    case "SELECT_BOTH_SLEEVES": {
      const next = new Set<PlacementKey>(state.activePlacements);
      next.add("left_sleeve");
      next.add("right_sleeve");
      const sorted = sortPlacements(Array.from(next));
      return {
        activePlacements: sorted,
        selectedPrintKey: "left_sleeve",
        pendingRemoveKey: null,
      };
    }

    case "SELECT":
      return {
        ...state,
        selectedPrintKey: action.key,
      };

    case "SET_ALL": {
      const unique = sortPlacements(Array.from(new Set(action.placements)));
      return {
        activePlacements: unique,
        selectedPrintKey: unique.includes(state.selectedPrintKey)
          ? state.selectedPrintKey
          : (unique[0] ?? state.selectedPrintKey),
        pendingRemoveKey: null,
      };
    }

    case "SWITCH_GARMENT": {
      if (action.sleevesEnabled) return state;
      const filtered = sortPlacements(
        state.activePlacements.filter((k) => !isSleevePlacement(k))
      );
      return {
        activePlacements: filtered,
        selectedPrintKey: filtered.includes(state.selectedPrintKey)
          ? state.selectedPrintKey
          : (filtered[0] ?? state.selectedPrintKey),
        pendingRemoveKey:
          state.pendingRemoveKey && isSleevePlacement(state.pendingRemoveKey)
            ? null
            : state.pendingRemoveKey,
      };
    }
  }
}
