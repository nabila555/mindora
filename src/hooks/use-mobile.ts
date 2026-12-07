import { useMediaQuery } from "@/hooks/use-media-query";

export const MOBILE_BREAKPOINT = 768;

/** True below the `md` breakpoint. Always false during server rendering. */
export function useIsMobile(): boolean {
  return useMediaQuery(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);
}
