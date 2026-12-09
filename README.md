# Student Information Management System (SIMS)

## Group 5 Assignment

**Topic:** API Design and Integration: REST, GraphQL and gRPC

## Group Members

| No. | Name              | Student ID |
| --- | ----------------- | ---------- |
| 1   | Edosa Chala       | 1400609    |
| 2   | Elias Derso       | 1400626    |
| 3   | Endalelign Zenebe | 1400655    |

## Project Description

The Student Information Management System (SIMS) is a web-based application designed to manage student-related academic information. The system aims to simplify academic administration by providing a centralized platform for managing students, instructors, courses, registrations, grades, and academic records.

This project is developed as part of Group 5's assignment on API Design and Integration, focusing on the implementation and integration of REST, GraphQL, and gRPC technologies.

## Project Objectives

The main objectives of the Student Information Management System are:

- To develop a centralized platform for managing student academic information.
- To simplify student enrollment and course registration processes.
- To improve the management of instructors, courses, grades, and academic records.
- To implement and integrate REST, GraphQL, and gRPC APIs.
- To provide secure authentication using JSON Web Tokens (JWT).
- To improve communication between frontend and backend applications.
- To understand the differences, advantages, and use cases of different API technologies.

## Technologies

- **Frontend:** React.js
- **Backend:** Node.js and Express.js
- **Database:** PostgreSQL
- **Authentication:** JSON Web Token (JWT)
- **Version Control:** Git and GitHub
- **API Technologies:** REST, GraphQL and gRPC

## Main System Components

The system is designed around the following components:

1. **Student Management:** Manage student registration, profiles, and personal information.
2. **Instructor Management:** Manage instructor details and assigned courses.
3. **Course Management:** Create, update, and manage academic courses.
4. **Course Registration:** Allow students to register for available courses.
5. **Grade Management:** Record, update, and view student grades.
6. **Academic Records:** Maintain student academic histories and performance information.

## System Users and Their Responsibilities

The system is intended to support three main categories of users.

### 1. Administrator

- Manage student and instructor information.
- Create, update, and manage courses.
- Monitor student registrations and academic records.
- Manage user accounts and system operations.

### 2. Instructor

- View assigned courses.
- Access student information related to their courses.
- Record and update student grades.
- Monitor student academic performance.

### 3. Student

- View personal academic information.
- Browse available courses.
- Register for courses.
- View grades and academic records.

_Note: These roles describe the intended functionality and should be updated according to the actual implementation._

## API Design and Integration

This assignment focuses on three API technologies:

### 1. REST API

REST (Representational State Transfer) is an architectural style that uses HTTP methods to access and manipulate resources.

Common HTTP methods include:

- **GET:** Retrieve information.
- **POST:** Create new resources.
- **PUT:** Update existing resources.
- **DELETE:** Remove resources.

Example endpoints:

| Method | Endpoint          | Description                |
| ------ | ----------------- | -------------------------- |
| GET    | /api/students     | Retrieve all students      |
| GET    | /api/students/:id | Retrieve a student         |
| POST   | /api/students     | Register a student         |
| PUT    | /api/students/:id | Update student information |
| DELETE | /api/students/:id | Delete a student           |

### 2. GraphQL

GraphQL is a query language and runtime for APIs that allows clients to request specific data.

Its main operations include:

- **Query:** Retrieve data.
- **Mutation:** Create, update, or delete data.

Example GraphQL query:

```graphql
query {
  students {
    id
    name
    email
  }
}
```

Example mutation:

```graphql
mutation {
  createStudent(name: "Abebe Kebede", email: "abebe@example.com") {
    id
    name
    email
  }
}
```

These examples illustrate the intended API design; they must be adjusted to match the actual GraphQL schema.

### 3. gRPC

gRPC is a high-performance Remote Procedure Call (RPC) framework that enables communication between services using Protocol Buffers.

Example service definition:

```protobuf
syntax = "proto3";

service StudentService {
  rpc GetStudent (StudentRequest) returns (StudentResponse);
}

message StudentRequest {
  int32 id = 1;
}

message StudentResponse {
  int32 id = 1;
  string name = 2;
  string email = 3;
}
```

This example represents a proposed service definition and should be tested before being reported as implemented.

## API Comparison and Integration Goals

The project explores three API technologies and their different approaches to application communication.

| Feature         | REST API                     | GraphQL                | gRPC                    |
| --------------- | ---------------------------- | ---------------------- | ----------------------- |
| Communication   | HTTP                         | HTTP                   | HTTP/2                  |
| Data Format     | JSON (commonly)              | JSON (commonly)        | Protocol Buffers        |
| Data Access     | Multiple endpoints           | Usually one endpoint   | Service methods         |
| Main Operations | GET, POST, PUT, DELETE       | Queries and Mutations  | RPC methods             |
| Main Advantage  | Simplicity and compatibility | Flexible data fetching | Efficient communication |

### Integration Goals

- Implement REST endpoints for managing system resources.
- Design GraphQL schemas, queries, and mutations.
- Define gRPC services and messages using Protocol Buffers.
- Test each API independently.
- Compare their performance, structure, and ease of integration.

**Important:** A technology should only be marked as implemented after its code has been developed and successfully tested.

## Project Structure

```text
StudentInformationManagementSystem/
│
├── client/                 # Frontend application
│
├── server/                 # Backend application
│
├── README.md               # Project documentation
│
├── TODO.md                 # Development tasks
│
└── .gitignore              # Files excluded from Git
```

## Running the Project

### Backend Setup

```bash
cd server
npm install
npm run dev
```

### Frontend Setup

```bash
cd client
npm install
npm run dev
```

Configure the required environment variables using the provided `.env.example` files.

Do not upload real passwords, tokens, database credentials, or secret keys to GitHub.

## Expected Project Outcomes

After completing the project, the group expects to achieve:

1. A functional Student Information Management System.
2. Practical experience developing REST APIs using Node.js and Express.js.
3. Experience designing and integrating GraphQL APIs.
4. Understanding of gRPC communication using Protocol Buffers.
5. Improved knowledge of API testing, documentation, and integration.
6. Experience with collaborative software development using Git and GitHub.

## Future Improvements

Potential future improvements include:

- Student attendance management.
- Automated academic report generation.
- Email notifications for important academic activities.
- Advanced student performance analytics.
- Improved role-based access control.
- API monitoring and performance optimization.

## API Documentation and Testing

The project should include:

- REST API endpoint documentation.
- GraphQL schema, queries, and mutations.
- gRPC service definitions and Protocol Buffer files.
- API testing examples and test results.
- Documentation of integration challenges and solutions.

Test results should be documented for each API technology before claiming successful implementation.

## Team Collaboration

GitHub is used for source-code management, task coordination, version history, and collaboration among the three group members.

Each member should contribute through their own GitHub account using meaningful commits and documented changes.

The team follows a collaborative development workflow:

1. Clone the project repository.
2. Create a separate branch for each contribution.
3. Make and test changes.
4. Commit changes with descriptive messages.
5. Push branches to GitHub.
6. Create pull requests for review.
7. Merge approved changes into the main branch.

## API Security and Error Handling

Security and error handling are important aspects of API design and integration in the Student Information Management System.

### API Security
The system considers the following security measures:

- **JWT Authentication:** Used to verify authenticated users.
- **Role-Based Access Control:** Restricts access according to user responsibilities.
- **Input Validation:** Helps prevent invalid data from being submitted.
- **Environment Variables:** Protect sensitive configuration information, such as database credentials and secret keys.

### Error Handling

The system uses appropriate HTTP status codes to communicate API request results.

| Status Code | Description |
|---|---|
| 200 | Request completed successfully |
| 201 | Resource created successfully |
| 400 | Invalid request |
| 401 | Authentication required |
| 403 | Access forbidden |
| 404 | Resource not found |
| 500 | Internal server error |

These practices help improve API reliability, security, and maintainability.