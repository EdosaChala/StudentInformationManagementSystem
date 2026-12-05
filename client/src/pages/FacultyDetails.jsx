import { useEffect, useState } from "react";
import { Link as RouterLink, useParams } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { getFacultyAssignments, getFacultyById } from "../api/facultyApi";

export default function FacultyDetails() {
  const { id } = useParams();
  const [faculty, setFaculty] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadProfile() {
      setLoading(true);
      setError("");

      try {
        const [profile, assignmentResult] = await Promise.all([
          getFacultyById(id),
          getFacultyAssignments(id),
        ]);
        if (!cancelled) {
          setFaculty({ ...profile, courses: assignmentResult.data || [] });
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.message ||
              "Unable to load faculty profile."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadProfile();

    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <Box sx={{ display: "grid", placeItems: "center", p: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error || !faculty) {
    return (
      <Box sx={{ p: 4 }}>
        <Alert severity="error">
          {error || "Faculty member not found."}
        </Alert>
        <Button
          component={RouterLink}
          to="/department-head/faculty"
          sx={{ mt: 2 }}
          startIcon={<ArrowBackIcon />}
        >
          Back to faculty
        </Button>
      </Box>
    );
  }

  const courses = faculty.courses || [];

  return (
    <Box sx={{ p: { xs: 2, md: 4 }, maxWidth: 1200, mx: "auto" }}>
      <Button
        component={RouterLink}
        to="/department-head/faculty"
        startIcon={<ArrowBackIcon />}
        sx={{ mb: 2 }}
      >
        Back to faculty
      </Button>

      <Card variant="outlined" sx={{ mb: 3 }}>
        <CardContent sx={{ p: { xs: 2, md: 4 } }}>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={2}
            justifyContent="space-between"
          >
            <Box>
              <Typography variant="h4" fontWeight={700}>
                {faculty.firstName} {faculty.lastName}
              </Typography>
              <Typography color="text.secondary" sx={{ mt: 1 }}>
                Staff ID: {faculty.staffId}
              </Typography>
              <Typography color="text.secondary">
                {faculty.academicRank}
              </Typography>
            </Box>

            <Chip
              label={faculty.status}
              color={faculty.status === "active" ? "success" : "default"}
              sx={{ alignSelf: "flex-start" }}
            />
          </Stack>

          <Divider sx={{ my: 3 }} />

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "1fr",
                sm: "repeat(2, 1fr)",
              },
              gap: 3,
            }}
          >
            <Info label="Email" value={faculty.email} />
            <Info label="Phone" value={faculty.phone} />
            <Info label="Qualification" value={faculty.qualification} />
            <Info label="Specialization" value={faculty.specialization} />
          </Box>
        </CardContent>
      </Card>

      <Stack
        direction={{ xs: "column", sm: "row" }}
        justifyContent="space-between"
        sx={{ mb: 2 }}
      >
        <Box>
            <Typography variant="h5" fontWeight={700}>
            Course Assignments
          </Typography>
          <Typography color="text.secondary">
            Course-level and section-level teaching assignments recorded for this faculty member.
          </Typography>
        </Box>

        <Chip
          label={`${courses.length} assignment${courses.length === 1 ? "" : "s"}`}
          variant="outlined"
        />
      </Stack>

      <TableContainer component={Paper} variant="outlined">
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Course code</TableCell>
              <TableCell>Course title</TableCell>
              <TableCell>Credits</TableCell>
              <TableCell>Semester</TableCell>
              <TableCell>Academic year</TableCell>
              <TableCell>Section</TableCell>
              <TableCell>Assignment type</TableCell>
              <TableCell>Status</TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {courses.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} align="center" sx={{ py: 4 }}>
                  No course assignments found.
                </TableCell>
              </TableRow>
            ) : (
              courses.map((course) => (
                <TableRow
                  key={`${course.id}-${course.sectionId || "course"}`}
                  hover
                >
                  <TableCell>{course.courseCode}</TableCell>
                  <TableCell>{course.courseName || course.title || "—"}</TableCell>
                  <TableCell>{course.creditHours ?? course.credits ?? "—"}</TableCell>
                  <TableCell>{course.semester || "—"}</TableCell>
                  <TableCell>{course.academicYear || "—"}</TableCell>
                  <TableCell>{course.sectionCode || "—"}</TableCell>
                  <TableCell>{course.assignmentType || "—"}</TableCell>
                  <TableCell>{course.status || "—"}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}

function Info({ label, value }) {
  return (
    <Box>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography sx={{ mt: 0.5 }}>
        {value || "Not provided"}
      </Typography>
    </Box>
  );
}
