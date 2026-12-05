import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import AccountBalanceOutlinedIcon from "@mui/icons-material/AccountBalanceOutlined";
import PersonOutlineOutlinedIcon from "@mui/icons-material/PersonOutlineOutlined";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";
import { assignCollegeDepartmentHead, getCollegeDepartmentHeadManagement } from "../services/api";

const fullName = (person) =>
  person ? `${person.firstName || ""} ${person.lastName || ""}`.trim() || "Unnamed faculty member" : "";

export default function CollegeDepartmentHeadManagement() {
  const [departments, setDepartments] = useState([]);
  const [selections, setSelections] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadDepartments = useCallback(async ({ quiet = false } = {}) => {
    if (quiet) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const result = await getCollegeDepartmentHeadManagement();
      const collegeId = Number(result?.college?.id);
      const rows = Array.isArray(result?.departments) && collegeId > 0
        ? result.departments.filter((department) => Number(department.collegeId) === collegeId)
        : [];
      setDepartments(rows);
      setSelections(Object.fromEntries(rows.map((d) => [d.id, d.currentHead?.id ? String(d.currentHead.id) : ""])));
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Unable to load departments. Please try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

  const saveAssignment = async (department) => {
    const userId = selections[department.id] || null;
    setSavingId(department.id);
    setError("");
    setSuccess("");
    try {
      await assignCollegeDepartmentHead(department.id, userId);
      setSuccess(userId ? `${fullName(department.candidates.find((c) => String(c.id) === String(userId)) || (String(department.currentHead?.id) === String(userId) ? department.currentHead : null)) || "Department Head"} assigned to ${department.name}.` : `Department Head assignment removed from ${department.name}.`);
      await loadDepartments({ quiet: true });
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Unable to save this assignment. Please try again.");
    } finally {
      setSavingId(null);
    }
  };

  const assignedCount = departments.filter((d) => d.currentHead).length;
  const pendingCount = departments.length - assignedCount;

  return (
    <Box sx={{ minHeight: "100%", bgcolor: "#f5f7fb", p: { xs: 2, sm: 3, md: 4 } }}>
      <Box sx={{ maxWidth: 1180, mx: "auto" }}>
        <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} spacing={2} sx={{ mb: 3 }}>
          <Box>
            <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 0.75 }}>
              <Avatar sx={{ bgcolor: "#e8edff", color: "#3446a5", width: 42, height: 42 }}><AccountBalanceOutlinedIcon /></Avatar>
              <Typography variant="h4" sx={{ fontWeight: 750, letterSpacing: "-0.03em", color: "#17233b", fontSize: { xs: "1.65rem", sm: "2rem" } }}>Department Head Management</Typography>
            </Stack>
            <Typography color="text.secondary" sx={{ maxWidth: 700 }}>
              Assign one Department Head to each department in your College. Eligible candidates are active lecturers from that same department only.
            </Typography>
          </Box>
          <Button variant="outlined" startIcon={refreshing ? <CircularProgress size={16} /> : <RefreshOutlinedIcon />} onClick={() => loadDepartments({ quiet: true })} disabled={loading || refreshing} sx={{ alignSelf: { xs: "flex-start", sm: "center" }, whiteSpace: "nowrap" }}>
            Refresh list
          </Button>
        </Stack>

        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(3, 1fr)" }, gap: 1.5, mb: 3 }}>
          {[
            { label: "Departments", value: loading ? "—" : departments.length, color: "#3549a8" },
            { label: "With a Department Head", value: loading ? "—" : assignedCount, color: "#16805d" },
            { label: "Unassigned", value: loading ? "—" : pendingCount, color: "#a05d12" },
          ].map((item) => (
            <Card key={item.label} variant="outlined" sx={{ borderColor: "#e4e9f2", borderRadius: 2.5, boxShadow: "0 3px 14px rgba(20,35,70,.035)" }}>
              <CardContent sx={{ py: "16px !important" }}>
                <Typography variant="body2" color="text.secondary">{item.label}</Typography>
                <Typography variant="h4" sx={{ mt: 0.5, fontWeight: 750, color: item.color }}>{item.value}</Typography>
              </CardContent>
            </Card>
          ))}
        </Box>

        {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{error}</Alert>}
        {success && <Alert severity="success" onClose={() => setSuccess("")} sx={{ mb: 2, borderRadius: 2 }}>{success}</Alert>}

        {loading ? (
          <Card variant="outlined" sx={{ p: 6, textAlign: "center", borderColor: "#e4e9f2", borderRadius: 2.5 }}>
            <CircularProgress />
            <Typography color="text.secondary" sx={{ mt: 2 }}>Loading college departments…</Typography>
          </Card>
        ) : departments.length === 0 ? (
          <Card variant="outlined" sx={{ p: { xs: 4, sm: 6 }, textAlign: "center", borderColor: "#e4e9f2", borderRadius: 2.5 }}>
            <AccountBalanceOutlinedIcon sx={{ color: "#9aa6bb", fontSize: 42, mb: 1 }} />
            <Typography variant="h6" fontWeight={700}>No departments found</Typography>
            <Typography color="text.secondary" sx={{ mt: 0.5 }}>There are no departments available in your College to manage yet.</Typography>
          </Card>
        ) : (
          <Stack spacing={2}>
            {departments.map((department) => {
              const candidates = Array.isArray(department.candidates) ? department.candidates : [];
              const currentId = department.currentHead?.id ? String(department.currentHead.id) : "";
              const availableCandidates = department.currentHead && !candidates.some((candidate) => String(candidate.id) === currentId)
                ? [department.currentHead, ...candidates]
                : candidates;
              const selectedId = selections[department.id] ?? currentId;
              const changed = selectedId !== currentId;
              const status = department.status || "Unknown";
              return (
                <Card key={department.id} variant="outlined" sx={{ borderColor: "#e1e7f0", borderRadius: 2.5, boxShadow: "0 4px 16px rgba(20,35,70,.035)" }}>
                  <CardContent sx={{ p: { xs: 2, sm: 2.5 }, "&:last-child": { pb: { xs: 2, sm: 2.5 } } }}>
                    <Stack direction={{ xs: "column", md: "row" }} spacing={2.5} alignItems={{ md: "center" }}>
                      <Box sx={{ minWidth: { md: 225 }, flex: "0 0 auto" }}>
                        <Typography variant="h6" sx={{ fontWeight: 700, color: "#17233b", lineHeight: 1.3 }}>{department.name}</Typography>
                        <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.75 }}>
                          <Chip size="small" label={department.code || "No code"} variant="outlined" sx={{ fontWeight: 600, borderColor: "#dbe2ef" }} />
                          <Chip size="small" label={status} color={String(status).toLowerCase() === "active" ? "success" : "default"} />
                        </Stack>
                      </Box>
                      <Divider orientation="vertical" flexItem sx={{ display: { xs: "none", md: "block" }, borderColor: "#e9edf4" }} />
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, letterSpacing: ".06em", textTransform: "uppercase" }}>Current Department Head</Typography>
                        {department.currentHead ? (
                          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mt: 0.7 }}>
                            <Avatar sx={{ width: 34, height: 34, bgcolor: "#eaf4ef", color: "#247352", fontSize: 13, fontWeight: 700 }}>{department.currentHead.firstName?.[0]}{department.currentHead.lastName?.[0]}</Avatar>
                            <Box sx={{ minWidth: 0 }}>
                              <Typography fontWeight={650} noWrap>{fullName(department.currentHead)}</Typography>
                              <Typography variant="body2" color="text.secondary" noWrap>{department.currentHead.email || "No email listed"}</Typography>
                            </Box>
                          </Stack>
                        ) : (
                          <Typography variant="body2" sx={{ mt: 1, color: "#9a681d" }}>No Department Head assigned</Typography>
                        )}
                      </Box>
                      <Box sx={{ width: { xs: "100%", md: 290 }, flex: "0 1 290px" }}>
                        <TextField select fullWidth size="small" label="Choose a Department Head" value={selectedId} onChange={(event) => { setSelections((previous) => ({ ...previous, [department.id]: event.target.value })); setSuccess(""); }}>
                          <MenuItem value=""><em>Unassigned</em></MenuItem>
                          {availableCandidates.map((candidate) => (
                            <MenuItem key={candidate.id} value={String(candidate.id)}>
                              <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
                                <PersonOutlineOutlinedIcon fontSize="small" sx={{ color: "text.secondary" }} />
                                <Box sx={{ minWidth: 0 }}><Typography variant="body2" noWrap>{fullName(candidate)}</Typography><Typography variant="caption" color="text.secondary" noWrap>{candidate.email || candidate.role || "Faculty"}</Typography></Box>
                              </Stack>
                            </MenuItem>
                          ))}
                        </TextField>
                        {candidates.length === 0 && <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.6 }}>No eligible active faculty in this department.</Typography>}
                      </Box>
                      <Stack direction="row" spacing={1} sx={{ flexShrink: 0, alignSelf: { xs: "stretch", md: "center" } }}>
                        <Button variant="contained" startIcon={savingId === department.id ? <CircularProgress size={16} color="inherit" /> : <SaveOutlinedIcon />} disabled={!changed || savingId !== null} onClick={() => saveAssignment(department)} sx={{ flex: { xs: 1, md: "initial" }, textTransform: "none", fontWeight: 650, boxShadow: "none" }}>
                          {selectedId ? (currentId ? "Save" : "Assign") : "Save"}
                        </Button>
                        {currentId && <Button color="inherit" variant="outlined" aria-label={`Remove ${department.name} Department Head`} title="Remove assignment" disabled={savingId !== null} onClick={() => { if (window.confirm(`Remove the Department Head assignment for ${department.name}?`)) { setSelections((previous) => ({ ...previous, [department.id]: "" })); setSavingId(department.id); setError(""); setSuccess(""); assignCollegeDepartmentHead(department.id, null).then(async () => { setSuccess(`Department Head assignment removed from ${department.name}.`); await loadDepartments({ quiet: true }); }).catch((err) => setError(err.response?.data?.message || err.message || "Unable to remove this assignment. Please try again.")).finally(() => setSavingId(null)); } }} sx={{ minWidth: 42, px: 1, borderColor: "#dbe2ef" }}><DeleteOutlineOutlinedIcon fontSize="small" /></Button>}
                      </Stack>
                    </Stack>
                  </CardContent>
                </Card>
              );
            })}
          </Stack>
        )}
      </Box>
    </Box>
  );
}
