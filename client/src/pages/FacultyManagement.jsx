import { useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import SearchIcon from "@mui/icons-material/Search";
import { getFaculty } from "../api/facultyApi";

const ranks = [
  "Graduate Assistant",
  "Assistant Lecturer",
  "Lecturer",
  "Assistant Professor",
  "Associate Professor",
  "Professor",
];

const statusLabels = {
  active: "Active",
  inactive: "Inactive",
  on_leave: "On leave",
};

export default function FacultyManagement() {
  const [faculty, setFaculty] = useState([]);
  const [search, setSearch] = useState("");
  const [rank, setRank] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadFaculty() {
      setLoading(true);
      setError("");

      try {
        const result = await getFaculty({
          page: page + 1,
          limit: rowsPerPage,
          search: search.trim() || undefined,
          rank: rank || undefined,
          status: status || undefined,
        });

        if (!cancelled) {
          setFaculty(result.data);
          setTotal(result.pagination.total);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.message ||
              "Unable to load faculty. Please try again."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadFaculty();

    return () => {
      cancelled = true;
    };
  }, [page, rowsPerPage, search, rank, status]);

  function resetPageAndSet(setter, value) {
    setPage(0);
    setter(value);
  }

  return (
    <Box sx={{ p: { xs: 2, md: 4 }, maxWidth: 1400, mx: "auto" }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        alignItems={{ sm: "center" }}
        justifyContent="space-between"
        spacing={2}
        sx={{ mb: 3 }}
      >
        <Box>
          <Typography variant="h4" fontWeight={700}>
            Lecturer Management
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            View lecturer profiles and teaching responsibilities.
          </Typography>
        </Box>

        <Chip
          label={`${total} lecturers`}
          color="primary"
          variant="outlined"
        />
      </Stack>

      <Paper sx={{ p: 2, mb: 3 }} variant="outlined">
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={2}
        >
          <TextField
            fullWidth
            label="Search lecturers"
            placeholder="Name, staff ID, or email"
            value={search}
            onChange={(e) =>
              resetPageAndSet(setSearch, e.target.value)
            }
            InputProps={{
              startAdornment: (
                <SearchIcon sx={{ mr: 1, color: "text.secondary" }} />
              ),
            }}
          />

          <TextField
            select
            label="Academic rank"
            value={rank}
            onChange={(e) =>
              resetPageAndSet(setRank, e.target.value)
            }
            sx={{ minWidth: { md: 220 } }}
          >
            <MenuItem value="">All ranks</MenuItem>
            {ranks.map((item) => (
              <MenuItem key={item} value={item}>
                {item}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            select
            label="Status"
            value={status}
            onChange={(e) =>
              resetPageAndSet(setStatus, e.target.value)
            }
            sx={{ minWidth: { md: 160 } }}
          >
            <MenuItem value="">All statuses</MenuItem>
            <MenuItem value="active">Active</MenuItem>
            <MenuItem value="inactive">Inactive</MenuItem>
            <MenuItem value="on_leave">On leave</MenuItem>
          </TextField>
        </Stack>
      </Paper>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <TableContainer component={Paper} variant="outlined">
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Lecturer</TableCell>
              <TableCell>Staff ID</TableCell>
              <TableCell>Academic rank</TableCell>
              <TableCell>Contact</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right">Action</TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ py: 6 }}>
                  <CircularProgress size={28} />
                  <Typography sx={{ mt: 1 }} color="text.secondary">
                    Loading lecturers...
                  </Typography>
                </TableCell>
              </TableRow>
            ) : faculty.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ py: 5 }}>
                  No lecturers found.
                </TableCell>
              </TableRow>
            ) : (
              faculty.map((member) => (
                <TableRow key={member.id} hover>
                  <TableCell>
                    <Stack direction="row" spacing={1.5} alignItems="center">
                      <Avatar>
                        {member.firstName?.[0]}
                        {member.lastName?.[0]}
                      </Avatar>
                      <Box>
                        <Typography fontWeight={600}>
                          {member.firstName} {member.lastName}
                        </Typography>
                        <Typography
                          variant="body2"
                          color="text.secondary"
                        >
                          {member.specialization || "No specialization listed"}
                        </Typography>
                      </Box>
                    </Stack>
                  </TableCell>

                  <TableCell>{member.staffId}</TableCell>
                  <TableCell>{member.academicRank}</TableCell>
                  <TableCell>
                    <Typography variant="body2">
                      {member.email}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {member.phone || "No phone listed"}
                    </Typography>
                  </TableCell>

                  <TableCell>
                    <Chip
                      size="small"
                      label={statusLabels[member.status] || member.status}
                      color={
                        member.status === "active"
                          ? "success"
                          : member.status === "on_leave"
                            ? "warning"
                            : "default"
                      }
                    />
                  </TableCell>

                  <TableCell align="right">
                    <Button
                      component={RouterLink}
                      to={`/department-head/faculty/${member.id}`}
                      startIcon={<VisibilityOutlinedIcon />}
                      size="small"
                    >
                      View
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        <TablePagination
          component="div"
          count={total}
          page={page}
          onPageChange={(_, nextPage) => setPage(nextPage)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(e) => {
            setRowsPerPage(Number(e.target.value));
            setPage(0);
          }}
          rowsPerPageOptions={[5, 10, 25, 50]}
        />
      </TableContainer>
    </Box>
  );
}
