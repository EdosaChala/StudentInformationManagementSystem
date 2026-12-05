import { normalizeFAN } from "../utils/ethiopianValidation";

const API_BASE_URL = "http://localhost:5000/api";

/*
|--------------------------------------------------------------------------
| Normalize National ID
|--------------------------------------------------------------------------
*/

function normalizeNationalId(value) {
  return normalizeFAN(value) || "";
}

/*
|--------------------------------------------------------------------------
| Verify National ID
|--------------------------------------------------------------------------
|
| This is a PUBLIC endpoint.
|
| The applicant does not need to be logged in.
|
|--------------------------------------------------------------------------
*/

export async function verifyFreshmanNationalId(
  nationalId
) {
  const normalizedNationalId =
    normalizeNationalId(nationalId);

  if (!normalizedNationalId) {
    throw new Error(
      String(nationalId ?? "").trim()
        ? "FAN must contain exactly 12 digits."
        : "FAN is required."
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Encode the National ID safely for the URL
  |--------------------------------------------------------------------------
  */

  const encodedNationalId =
    encodeURIComponent(
      normalizedNationalId
    );

  const response = await fetch(
    `${API_BASE_URL}/freshman/eligibility/${encodedNationalId}`,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
    }
  );

  let data = {};

  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    throw new Error(
      data?.message ||
        "Unable to verify the National ID."
    );
  }

  if (!data?.eligible || !data?.student) {
    throw new Error(
      data?.message ||
        "This National ID is not eligible for freshman registration."
    );
  }

  return data;
}

export default verifyFreshmanNationalId;
