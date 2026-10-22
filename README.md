# NEXUS Task Manager

NEXUS is a full-stack Kanban-style task management application. It lets users organize their work visually through drag-and-drop boards, with secure authentication and a clean, responsive interface.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-blue?logo=typescript&logoColor=white)
![.NET](https://img.shields.io/badge/.NET-8-512BD4?logo=dotnet&logoColor=white)
![SQL Server](https://img.shields.io/badge/SQL%20Server-CC2927?logo=microsoftsqlserver&logoColor=white)

---

## ✨ Features

- 📋 **Kanban Board** — organize tasks across customizable columns (e.g. To Do, In Progress, Done)
- 🖱️ **Drag & Drop** — smooth, intuitive task reordering and status updates
- 🔐 **JWT Authentication** — secure user registration and login
- ⚡ **Responsive UI** — built with React and TypeScript for a fast, type-safe experience
- 🗄️ **Persistent Storage** — backend powered by ASP.NET Core and SQL Server

---

## 🛠️ Tech Stack

**Frontend**

- React
- TypeScript
- Vite

**Backend**

- ASP.NET Core (C#)
- SQL Server
- JWT Authentication

---

## 📸 Screenshots

> _Add screenshots or a short demo GIF of the board, login page, and drag-and-drop in action here._

---

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18+)
- [.NET SDK](https://dotnet.microsoft.com/download) (v8+)
- [SQL Server](https://www.microsoft.com/sql-server) (local or remote instance)

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

### Backend Setup

```bash
cd backend
dotnet restore
dotnet ef database update
dotnet run
```

### Environment Variables

Create a `.env` file in the frontend folder and an `appsettings.json` (or `appsettings.Development.json`) in the backend with your own configuration, e.g.:

```
# Frontend .env
VITE_API_URL=https://localhost:5001/api
```

```json
// Backend appsettings.json (example)
{
  "ConnectionStrings": {
    "DefaultConnection": "Server=localhost;Database=NexusDb;Trusted_Connection=True;"
  },
  "Jwt": {
    "Key": "your-secret-key",
    "Issuer": "NexusTaskManager"
  }
}
```

---

## 📁 Project Structure

```
NEXUS/
├── frontend/       # React + TypeScript client
│   ├── src/
│   ├── public/
│   └── ...
├── backend/        # ASP.NET Core Web API
│   ├── Controllers/
│   ├── Models/
│   ├── Services/
│   └── ...
└── README.md
```

---

## 📄 License

This project is licensed under the MIT License.

---

## 👤 Author

**Marwan Nasser AbuJayyab**
Intelligent Systems and Computer Engineering student
