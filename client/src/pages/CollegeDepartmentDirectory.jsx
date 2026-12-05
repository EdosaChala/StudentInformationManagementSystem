import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  InputAdornment,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import AccountBalanceOutlinedIcon from "@mui/icons-material/AccountBalanceOutlined";
import PersonOutlineOutlinedIcon from "@mui/icons-material/PersonOutlineOutlined";
import SearchIcon from "@mui/icons-material/Search";
import { useNavigate } from "react-router-dom";
import { getCollegeDepartmentDirectory } from "../services/api";

function fullName(person) {
  return person
    ? `${person.firstName || ""} ${person.lastName || ""}`.trim() || "Unnamed Department Head"
    : "";
}

export default function CollegeDepartmentDirectory() {
  const navigate = useNavigate();
  const [college, setCollege] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await getCollegeDepartmentDirectory();
      const scopedCollege = result?.college || null;
      const departmentRows = Array.isArray(result?.departments) ? result.departments : [];
      setCollege(scopedCollege);
      setDepartments(
        scopedCollege?.id
          ? departmentRows.filter((department) =>
              Number(department.collegeId) === Number(scopedCollege.id) ||
              String(department.code || "").toUpperCase() === "GENERAL" ||
              String(department.name || "").trim().toLowerCase() === "general department"
            )
          : []
      );
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Unable to load your college departments.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  const filteredDepartments = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return departments;
    return departments.filter((department) => {
      const head = department.currentHead;
      return [department.name, department.code, fullName(head), head?.email]
        .some((value) => String(value || "").toLowerCase().includes(query));
    });
  }, [departments, search]);

  const assignedCount = departments.filter((department) => department.currentHead).length;

  return (
    <Box sx={{ minHeight: "100%", bgcolor: "#f5f7fb", p: { xs: 2, sm: 3, md: 4 } }}>
      <Box sx={{ maxWidth: 1180, mx: "auto" }}>
        <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} spacing={2} sx={{ mb: 3 }}>
          <Box>
            <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 0.75 }}>
              <Avatar sx={{ bgcolor: "#e8edff", color: "#3446a5", width: 42, height: 42 }}>
                <AccountBalanceOutlinedIcon />
              </Avatar>
              <Typography variant="h4" sx={{ fontWeight: 750, letterSpacing: "-0.03em", color: "#17233b", fontSize: { xs: "1.65rem", sm: "2rem" } }}>
                Departments
              </Typography>
            </Stack>
            <Typography color="text.secondary">
              {college?.name
                ? `Departments in ${college.name}, plus the shared General Department for temporary freshman placement.`
                : "Departments in your college, plus the shared General Department for temporary freshman placement."}
            </Typography>
          </Box>
          <Chip
            icon={<AccountBalanceOutlinedIcon />}
            label={college?.name || "My College"}
            sx={{ alignSelf: { xs: "flex-start", sm: "center" }, bgcolor: "#eef2ff", color: "#3446a5", fontWeight: 700, maxWidth: "100%" }}
          />
        </Stack>

        {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{error}</Alert>}

        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)" }, gap: 1.5, mb: 2.5 }}>
          {[
            { label: "Departments visible", value: loading ? "—" : departments.length, color: "#3549a8" },
            { label: "With a Department Head", value: loading ? "—" : assignedCount, color: "#16805d" },
          ].map((item) => (
            <Card key={item.label} variant="outlined" sx={{ borderColor: "#e4e9f2", borderRadius: 2.5, boxShadow: "0 3px 14px rgba(20,35,70,.035)" }}>
              <CardContent sx={{ py: "16px !important" }}>
                <Typography variant="body2" color="text.secondary">{item.label}</Typography>
                <Typography variant="h4" sx={{ mt: 0.5, fontWeight: 750, color: item.color }}>{item.value}</Typography>
              </CardContent>
            </Card>
          ))}
        </Box>

        <TextField
          fullWidth
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search departments or Department Heads"
          aria-label="Search departments or Department Heads"
          sx={{ mb: 2.5, bgcolor: "#fff", borderRadius: 2, "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon color="action" />
              </InputAdornment>
            ),
          }}
        />

        {loading ? (
          <Card variant="outlined" sx={{ p: 6, textAlign: "center", borderColor: "#e4e9f2", borderRadius: 2.5 }}>
            <CircularProgress />
            <Typography color="text.secondary" sx={{ mt: 2 }}>Loading your college departments…</Typography>
          </Card>
        ) : filteredDepartments.length === 0 ? (
          <Card variant="outlined" sx={{ p: { xs: 4, sm: 6 }, textAlign: "center", borderColor: "#e4e9f2", borderRadius: 2.5 }}>
            <AccountBalanceOutlinedIcon sx={{ color: "#9aa6bb", fontSize: 42, mb: 1 }} />
            <Typography variant="h6" fontWeight={700}>{departments.length ? "No matching departments" : "No departments found"}</Typography>
            <Typography color="text.secondary" sx={{ mt: 0.5 }}>
              {departments.length ? "Try another department or Department Head search." : "No departments are currently assigned to your College."}
            </Typography>
          </Card>
        ) : (
          <Stack spacing={1.5}>
            {filteredDepartments.map((department) => (
              <Card key={department.id} variant="outlined" sx={{ borderColor: "#e1e7f0", borderRadius: 2.5, boxShadow: "0 4px 16px rgba(20,35,70,.035)" }}>
                <CardContent sx={{ p: { xs: 2, sm: 2.5 }, "&:last-child": { pb: { xs: 2, sm: 2.5 } } }}>
                  <Stack direction={{ xs: "column", md: "row" }} spacing={2} alignItems={{ md: "center" }}>
                    <Box sx={{ flex: "1 1 38%", minWidth: 0 }}>
                      <Typography variant="h6" sx={{ fontWeight: 700, color: "#17233b", lineHeight: 1.3 }}>{department.name}</Typography>
                      <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.75 }}>
                        <Chip size="small" label={department.code || "No code"} variant="outlined" sx={{ fontWeight: 600, borderColor: "#dbe2ef" }} />
                        <Chip size="small" label={department.status || "Unknown"} color={String(department.status).toLowerCase() === "active" ? "success" : "default"} />
                      </Stack>
                      {String(department.code || "").toUpperCase() === "GENERAL" && (
                        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.75 }}>
                          Temporary freshman placement
                        </Typography>
                      )}
                    </Box>
                    <Box sx={{ flex: "1 1 62%", minWidth: 0, borderLeft: { md: "1px solid #e9edf4" }, pl: { md: 2.5 } }}>
                      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, letterSpacing: ".06em", textTransform: "uppercase" }}>
                        Department Head
                      </Typography>
                      {department.currentHead ? (
                        <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mt: 0.7 }}>
                          <Avatar sx={{ width: 36, height: 36, bgcolor: "#eaf4ef", color: "#247352", fontSize: 13, fontWeight: 700 }}>
                            {department.currentHead.firstName?.[0]}{department.currentHead.lastName?.[0]}
                          </Avatar>
                          <Box sx={{ minWidth: 0 }}>
                            <Typography fontWeight={650} noWrap>{fullName(department.currentHead)}</Typography>
                            <Typography variant="body2" color="text.secondary" noWrap>{department.currentHead.email || "No email listed"}</Typography>
                          </Box>
                        </Stack>
                      ) : (
                        <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.8 }}>
                          <PersonOutlineOutlinedIcon sx={{ color: "#a05d12" }} fontSize="small" />
                          <Typography variant="body2" sx={{ color: "#9a681d" }}>No Department Head assigned</Typography>
                        </Stack>
                      )}
                    </Box>
                  </Stack>
                  <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 2 }}>
                    <Button
                      variant="outlined"
                      onClick={() => navigate(`/students?departmentId=${encodeURIComponent(department.id)}`)}
                      sx={{ textTransform: "none", fontWeight: 650, borderRadius: 2 }}
                    >
                      View students
                    </Button>
                  </Box>
                </CardContent>
              </Card>
            ))}
          </Stack>
        )}
      </Box>
    </Box>
  );
}
