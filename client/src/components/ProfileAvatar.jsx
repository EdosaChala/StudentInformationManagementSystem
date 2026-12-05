import { useEffect, useState } from "react";

const SERVER_BASE_URL = "http://localhost:5000";

export default function ProfileAvatar({ userId, initials, className = "" }) {
  const [version, setVersion] = useState(0);
  const [imageUnavailable, setImageUnavailable] = useState(false);

  useEffect(() => {
    const refresh = () => {
      setImageUnavailable(false);
      setVersion(Date.now());
    };
    window.addEventListener("profile-picture-updated", refresh);
    return () => window.removeEventListener("profile-picture-updated", refresh);
  }, []);

  const src = userId
    ? `${SERVER_BASE_URL}/api/users/avatar/${encodeURIComponent(userId)}?v=${version}`
    : "";

  return (
    <div className={className} style={{ position: "relative", overflow: "hidden" }}>
      {src && !imageUnavailable ? (
        <img
          src={src}
          alt="Profile"
          onError={() => setImageUnavailable(true)}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
        />
      ) : initials}
    </div>
  );
}
