
import {
  Navigate,
  Outlet,
} from "react-router-dom";

function ProtectedRoute() {
  const token =
    localStorage.getItem(
      "sims_token"
    );

  const user = JSON.parse(
    localStorage.getItem(
      "sims_user"
    ) || "null"
  );

  if (!token || !user) {
    return (
      <Navigate
        to="/login"
        replace
      />
    );
  }

  return <Outlet />;
}

export default ProtectedRoute;
