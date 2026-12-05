import { useEffect, useState } from "react";
import {
  loadAccountProfile,
  loadAccountAvatar,
  type AccountProfile,
} from "./profile";

export function useAccountProfile(did: string | undefined) {
  const [state, setState] = useState<{
    did?: string;
    profile?: AccountProfile;
    avatar?: string;
    loading: boolean;
  }>({ loading: false });
  useEffect(() => {
    if (!did) return;
    let active = true;
    let objectURL: string | undefined;
    const controller = new AbortController();
    setState({ did, loading: true });
    void (async () => {
      try {
        const profile = await loadAccountProfile(did, controller.signal);
        if (!active) return;
        setState({ did, profile, loading: false });
        if (profile.avatar) {
          try {
            const blob = await loadAccountAvatar(
              profile.avatar,
              controller.signal,
            );
            if (active) {
              objectURL = URL.createObjectURL(blob);
              setState({ did, profile, avatar: objectURL, loading: false });
            }
          } catch {
            /* Profile text and initials remain usable when an avatar fails. */
          }
        }
      } catch {
        if (active) setState({ did, loading: false });
      }
    })();
    return () => {
      active = false;
      controller.abort();
      if (objectURL) URL.revokeObjectURL(objectURL);
    };
  }, [did]);
  return state.did === did ? state : { loading: Boolean(did) };
}
