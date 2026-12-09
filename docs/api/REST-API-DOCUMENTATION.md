\# REST API Documentation – Student Information Management System



\## 1. Introduction



The Student Information Management System (SIMS) uses REST (Representational State Transfer) principles to enable communication between the React frontend and Node.js backend.



The backend uses Express.js to define API endpoints, while PostgreSQL stores the application data.



\## 2. REST API Architecture



The system follows a client-server architecture.



\- Client: React.js application.

\- Server: Node.js and Express.js.

\- Database: PostgreSQL.

\- Communication: HTTP requests and JSON responses.

\- Authentication: JSON Web Token (JWT).



\## 3. Main API Resources



| Resource | Endpoint |

|---|---|

| Authentication | /api/auth |

| Students | /api/students |

| Faculty | /api/faculty |

| Courses | /api/courses |

| Enrollments | /api/enrollments |

| Grades | /api/grades |

| Departments | /api/departments |

| Transcripts | /api/transcripts |

| Registration | /api/registrations |



\## 4. HTTP Methods



\- GET: Retrieve existing resources.

\- POST: Create new resources.

\- PUT: Update existing resources.

\- PATCH: Partially update resources.

\- DELETE: Delete resources.



\## 5. Authentication and Authorization



SIMS uses JWT-based authentication to protect API endpoints. Role-based authorization restricts access according to the responsibilities of each system user.



\## 6. API Documentation and Testing



The REST API documentation will be expanded using OpenAPI/Swagger.



Each documented endpoint should include:

\- HTTP method and URL.

\- Request parameters.

\- Request body where applicable.

\- Authentication requirements.

\- Expected response.

\- Possible error responses.



\## 7. Implementation Status



This document provides an initial inventory of existing REST API resources. Detailed endpoint specifications and test evidence will be added after verification.



\*\*Note:\*\* An endpoint should only be reported as implemented and tested after its actual behavior has been verified.

