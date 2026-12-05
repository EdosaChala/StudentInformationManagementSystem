const API_BASE_URL = "http://localhost:5000/api";

export async function getFreshmanEligibilityRecords() {
  const token = localStorage.getItem("sims_token");

  if (!token) {
    throw new Error("Your session has expired. Please log in again.");
  }

  const response = await fetch(
    `${API_BASE_URL}/freshman-eligibility/records`,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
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
        `Unable to load freshman eligibility records (${response.status}).`
    );
  }

  return data;
}

export default getFreshmanEligibilityRecords;
