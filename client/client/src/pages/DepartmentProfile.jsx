
import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Card,
  CardContent,
  CircularProgress,
  Typography,
} from "@mui/material";

export default function DepartmentProfile() {
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(false);
  }, []);

  if (loading) {
    return (
      <Box
        sx={{
          minHeight: 300,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3 }}>
      <Typography
        variant="h4"
        fontWeight={700}
        mb={3}
      >
        Department Profile
      </Typography>

      <Card>
        <CardContent>
          <Typography
            variant="h6"
            gutterBottom
          >
            Department Information
          </Typography>

          <Alert severity="info">
            Department profile is ready. Backend
            information will be connected next.
          </Alert>
        </CardContent>
      </Card>
    </Box>
  );
}
