
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  getMyAcademicPlacement,
} from "../services/studentAcademicApi";

import "./DashboardAcademicCard.css";

function getCurrentUser() {
  try {
    return JSON.parse(
      localStorage.getItem("sims_user") || "null"
    );
  } catch {
    return null;
  }
}

function DashboardAcademicCard() {
  const navigate = useNavigate();

  const user = getCurrentUser();

  const role = user?.role || "";

  const isStudent =
    role === "STUDENT";

  const canManage = [
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD",
  ].includes(role);

  const [placement, setPlacement] =
    useState(null);

  const [loading, setLoading] =
    useState(isStudent);

  const [error, setError] =
    useState("");

  useEffect(() => {
    if (!isStudent) {
      return;
    }

    loadPlacement();
  }, [isStudent]);

  async function loadPlacement() {
    try {
      setLoading(true);
      setError("");

      const data =
        await getMyAcademicPlacement();

      setPlacement(data);
    } catch (err) {
      setError(
        err.message ||
          "Unable to load academic placement."
      );
    } finally {
      setLoading(false);
    }
  }

  const student =
    placement?.student || {};

  const academic =
    placement?.academic || {};

  const college =
    academic.college || {};

  const department =
    academic.department || {};

  const program =
    academic.program || {};

  const curriculum =
    academic.curriculum || {};

  /*
  |--------------------------------------------------------------------------
  | Staff version
  |--------------------------------------------------------------------------
  */

  if (canManage) {
    return (
      <section className="dashboard-academic-card">
        <div className="dashboard-academic-card__top">
          <div className="dashboard-academic-card__icon">
            🎓
          </div>

          <div className="dashboard-academic-card__heading">
            <span className="dashboard-academic-card__eyebrow">
              ACADEMIC MANAGEMENT
            </span>

            <h3>
              Student Academic Placement
            </h3>

            <p>
              Assign students to programs and
              approved curricula.
            </p>
          </div>
        </div>

        <div className="dashboard-academic-card__flow">
          <AcademicFlowItem
            number="01"
            label="College"
          />

          <FlowArrow />

          <AcademicFlowItem
            number="02"
            label="Department"
          />

          <FlowArrow />

          <AcademicFlowItem
            number="03"
            label="Program"
          />

          <FlowArrow />

          <AcademicFlowItem
            number="04"
            label="Curriculum"
          />
        </div>

        <div className="dashboard-academic-card__footer">
          <span>
            Manage student academic assignments
          </span>

          <button
            type="button"
            onClick={() =>
              navigate(
                "/student-academic"
              )
            }
          >
            Open Module →
          </button>
        </div>
      </section>
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Student version
  |--------------------------------------------------------------------------
  */

  return (
    <section className="dashboard-academic-card dashboard-academic-card--student">
      <div className="dashboard-academic-card__top">
        <div className="dashboard-academic-card__icon">
          🎓
        </div>

        <div className="dashboard-academic-card__heading">
          <span className="dashboard-academic-card__eyebrow">
            MY ACADEMIC PROFILE
          </span>

          <h3>
            Academic Placement
          </h3>

          <p>
            Your current university academic
            structure.
          </p>
        </div>

        {!loading && (
          <span
            className={
              academic.program
                ? "dashboard-academic-status dashboard-academic-status--success"
                : "dashboard-academic-status dashboard-academic-status--warning"
            }
          >
            {academic.program
              ? "PLACED"
              : "NOT PLACED"}
          </span>
        )}
      </div>

      {loading ? (
        <div className="dashboard-academic-loading">
          <div className="dashboard-academic-spinner" />
          <span>
            Loading academic profile...
          </span>
        </div>
      ) : error ? (
        <div className="dashboard-academic-error">
          <span>{error}</span>

          <button
            type="button"
            onClick={loadPlacement}
          >
            Try Again
          </button>
        </div>
      ) : (
        <>
          <div className="dashboard-academic-student">
            <strong>
              {student.fullName ||
                "Student"}
            </strong>

            <span>
              {student.studentId ||
                "Student ID unavailable"}
            </span>
          </div>

          <div className="dashboard-academic-grid">
            <AcademicInfo
              label="College"
              value={
                college.name ||
                "Not assigned"
              }
              code={college.code}
            />

            <AcademicInfo
              label="Department"
              value={
                department.name ||
                "Not assigned"
              }
              code={department.code}
            />

            <AcademicInfo
              label="Program"
              value={
                program.name ||
                "Not assigned"
              }
              code={program.code}
            />

            <AcademicInfo
              label="Degree level"
              value={
                academic.degreeLevel ||
                program.degreeLevel ||
                "Not assigned"
              }
            />

            <AcademicInfo
              label="Curriculum"
              value={
                curriculum.name ||
                "Not assigned"
              }
              code={
                curriculum.version
                  ? `Version ${curriculum.version}`
                  : undefined
              }
            />
          </div>

          <div className="dashboard-academic-card__footer">
            <span>
              View your complete academic placement
            </span>

            <button
              type="button"
              onClick={() =>
                navigate(
                  "/student-academic"
                )
              }
            >
              View Details →
            </button>
          </div>
        </>
      )}
    </section>
  );
}

/*
|--------------------------------------------------------------------------
| Academic flow item
|--------------------------------------------------------------------------
*/

function AcademicFlowItem({
  number,
  label,
}) {
  return (
    <div className="dashboard-academic-flow-item">
      <span className="dashboard-academic-flow-item__number">
        {number}
      </span>

      <span className="dashboard-academic-flow-item__label">
        {label}
      </span>
    </div>
  );
}

/*
|--------------------------------------------------------------------------
| Flow arrow
|--------------------------------------------------------------------------
*/

function FlowArrow() {
  return (
    <span className="dashboard-academic-flow-arrow">
      →
    </span>
  );
}

/*
|--------------------------------------------------------------------------
| Academic information
|--------------------------------------------------------------------------
*/

function AcademicInfo({
  label,
  value,
  code,
}) {
  return (
    <div className="dashboard-academic-info">
      <span className="dashboard-academic-info__label">
        {label}
      </span>

      <strong>
        {value}
      </strong>

      {code && (
        <span className="dashboard-academic-info__code">
          {code}
        </span>
      )}
    </div>
  );
}

export default DashboardAcademicCard;
