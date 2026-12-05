"use client";

import { useState } from "react";
import "./profile-card.css";

type ProfileCardProps = {
  profile?: { displayName?: string; handle?: string };
  avatar?: string;
  loading?: boolean;
};

export function ProfileCard({
  profile,
  avatar,
  loading = false,
}: ProfileCardProps) {
  const [failedAvatar, setFailedAvatar] = useState<string>();
  const handle = profile?.handle?.trim().replace(/^@/, "");
  const name = profile?.displayName?.trim() || handle || "Your Account";
  const details = handle
    ? `@${handle}`
    : loading
      ? "Loading Account Details…"
      : "Account details unavailable";
  const initials =
    (profile?.displayName?.trim() || handle || "")
      .split(/[\s._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => Array.from(part)[0])
      .join("")
      .toLocaleUpperCase() || "R";
  // The parent fetches the public image with privacy controls. Never turn an
  // unexpected remote URL into an automatic image request from this card.
  const safeAvatar = avatar?.startsWith("blob:") ? avatar : undefined;

  return (
    <section
      className="profile-card"
      aria-label="Signed-in Account"
      aria-busy={loading || undefined}
    >
      <div className="profile-card-avatar" aria-hidden="true">
        {safeAvatar && safeAvatar !== failedAvatar ? (
          <img
            src={safeAvatar}
            alt=""
            width={44}
            height={44}
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setFailedAvatar(safeAvatar)}
          />
        ) : (
          <span>{initials}</span>
        )}
      </div>
      <div className="profile-card-details">
        <span className="profile-card-name" title={name}>
          {name}
        </span>
        <span className="profile-card-handle" title={details}>
          {details}
        </span>
      </div>
    </section>
  );
}

export default ProfileCard;
